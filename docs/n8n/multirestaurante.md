# n8n multirestaurante: cómo resolver `restaurant_id` por canal

Estado: **propuesta**, sin aplicar. Depende del borrador
[`supabase/migrations/drafts/20261202220000_piloto_restaurant_channels.sql`](../../supabase/migrations/drafts/20261202220000_piloto_restaurant_channels.sql),
que no se ha ejecutado en ningún entorno. Los workflows de `n8n/` siguen usando el restaurante
fijo Demo 1 hasta que se apruebe y aplique esa migración.

## Situación actual

- La web ya es multirestaurante: un usuario puede ser propietario de hasta 10 restaurantes
  (`create_restaurant`), pertenecer a otros como administrador o empleado
  (`restaurant_members`) y la RLS (`is_restaurant_member` / `is_restaurant_admin`) aísla cada
  consulta. En el panel hay un selector de restaurante activo (se recuerda en
  `localStorage`, que solo es una preferencia de interfaz) y la opción «Crear restaurante».
- n8n no: `n8n/drafts/subworkflow.js` y `n8n/subworkflow-draft.js` fijan
  `restaurant_id = '3de87f08-…'` (Demo 1) y el prompt del agente usa
  `$now.setZone("Europe/Madrid")`.

## Modelo propuesto

Tabla `public.restaurant_channels`:

| columna              | uso                                                                       |
| -------------------- | ------------------------------------------------------------------------- |
| `restaurant_id`      | restaurante al que pertenece el canal                                     |
| `channel`            | `telegram` o `whatsapp`                                                   |
| `channel_identifier` | WhatsApp: `phone_number_id`. Telegram: id numérico del bot (o `@usuario`) |
| `display_name`       | etiqueta opcional para humanos                                            |
| `active`             | permite desactivar un canal sin borrarlo                                  |

- `UNIQUE (channel, channel_identifier)`: un número de WhatsApp o un bot de Telegram
  pertenece a **un solo** restaurante. Un restaurante puede tener varios canales.
- Escritura solo con `service_role`. Propietarios/administradores pueden leer los canales de
  su restaurante. Ningún token se guarda aquí: los tokens siguen siendo credenciales de n8n.
- RPC `piloto_resolve_restaurant_channel(p_channel, p_channel_identifier)` (solo
  `service_role`) → `restaurant_id`, `restaurant_name`, `timezone`. Devuelve 0 filas si el
  canal no está registrado o está desactivado.
- RPC `piloto_restaurant_now(p_restaurant_id)` → hora local según `restaurants.timezone`,
  para sustituir `now() AT TIME ZONE 'Europe/Madrid'` en las RPC del bot (ver notas al final
  del borrador SQL).

## Flujo en n8n

```
Trigger (Telegram / WhatsApp)
  → Extraer identificador de canal
  → HTTP POST /rest/v1/rpc/piloto_resolve_restaurant_channel   (credencial service_role)
  → IF sin filas → registrar y terminar (no responder con datos)
  → Agente IA (prompt con restaurant_name y fecha en timezone)
  → Tool PILOTO (subworkflow) con restaurant_id del paso de resolución
```

### 1. Obtener el identificador de canal

- **WhatsApp Cloud API**: cada webhook trae
  `entry[0].changes[0].value.metadata.phone_number_id`. Es el identificador a buscar. No
  usar el número visible (`display_phone_number`), que puede cambiar de formato.
- **Telegram**: el webhook **no** dice qué bot lo recibió; cada Telegram Trigger está ligado
  a una credencial (un bot). Opciones, de más simple a más flexible:
  1. Un Telegram Trigger por bot, seguido de un nodo _Set_ con
     `channel_identifier = <id numérico del bot>` (el número antes de `:` en el token, o
     `getMe.id`). El id del bot no es secreto, pero **nunca** copies el token entero.
  2. Un webhook propio por bot (`/webhook/telegram/<bot_id>`) y leer el id de la ruta.

Normalizar siempre a texto sin espacios antes de llamar a la RPC.

### 2. Resolver el restaurante

Nodo HTTP Request (credencial Supabase con `service_role`, guardada en n8n, nunca en el
repositorio):

```http
POST {{SUPABASE_URL}}/rest/v1/rpc/piloto_resolve_restaurant_channel
Content-Type: application/json

{ "p_channel": "whatsapp", "p_channel_identifier": "{{ phone_number_id }}" }
```

Respuesta: `[{ "restaurant_id": "…", "restaurant_name": "…", "timezone": "Europe/Madrid" }]`.

- Lista vacía → canal desconocido: no invocar al agente ni a herramientas, no responder con
  información de ningún restaurante; solo registrar el evento.
- Error HTTP → no continuar con un restaurante por defecto. **Nunca** caer en Demo 1 como
  valor de reserva.

### 3. Propagar `restaurant_id` de forma segura

- `restaurant_id` sale **solo** del paso de resolución. No debe ser un parámetro que rellene
  el modelo (`fromAi`) ni leerse del texto del usuario: la descripción actual de la tool ya
  dice «No incluyas restaurant_id», y debe mantenerse.
- El workflow principal pasa `restaurant_id` al subworkflow junto a `channel`,
  `telegram_user_id`/`whatsapp_phone` y `private_chat`.
- En el subworkflow, «Normalize and Validate Request» deja de usar la constante y toma
  `raw.restaurant_id` (validando formato UUID; si falta o no es válido → `error`). La carga
  de ajustes del restaurante (`restaurantSettings`) debe buscar ese mismo id en lugar del
  literal de Demo 1.
- Los filtros `restaurant_id eq …` de los nodos Supabase y los `p_restaurant_id` de las
  RPC ya leen `$("Normalize and Validate Request").first().json.restaurant_id`, así que no
  cambian.
- Memoria del agente: la clave de sesión debe incluir el restaurante
  (`<restaurant_id>:<chat_id>`) para que un mismo usuario que escribe a dos restaurantes no
  mezcle conversaciones.

### 4. Zona horaria

- Prompt: sustituir `$now.setZone("Europe/Madrid")` por
  `$now.setZone($('Resolver restaurante').first().json.timezone)` y el texto «Fecha actual en
  Europe/Madrid» por la zona devuelta.
- SQL: usar `piloto_restaurant_now(p_restaurant_id)` en las RPC del bot (cambio aparte,
  documentado al final del borrador de migración).
- La web ya usa `restaurants.timezone` (`todayIn` / `nowTimeIn` en
  `src/lib/domain/dates.ts`) y `create_restaurant` recibe la zona del navegador.

## Alta de un canal (operación manual, por ahora)

Mientras no exista una pantalla en Configuración, un responsable con acceso a la consola de
Supabase inserta la fila con `service_role` (ejemplo con valores ficticios en el borrador
SQL). Una futura RPC `register_restaurant_channel` para propietarios podría permitirlo desde
la web, validando con `is_restaurant_admin`.

## Pruebas recomendadas (en un proyecto Supabase de pruebas, no en producción)

1. Dos restaurantes con un canal WhatsApp cada uno: un mensaje a cada número crea la reserva
   solo en su restaurante.
2. `phone_number_id` desconocido: no hay respuesta ni escritura.
3. Canal desactivado (`active = false`): mismo comportamiento que desconocido.
4. Intentar dar de alta el mismo `phone_number_id` en otro restaurante: falla por
   `restaurant_channels_channel_identifier_key`.
5. Usuario autenticado no administrador: `select` sobre `restaurant_channels` no devuelve
   filas; `insert` falla por permisos.
6. Restaurante con `timezone = 'America/Mexico_City'`: «mañana» y «reserva futura» se calculan
   con su hora local.
