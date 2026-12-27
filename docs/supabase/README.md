# Supabase de PILOTO

La app se conecta directamente al proyecto Supabase configurado en `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Supabase Auth gestiona registro, inicio y cierre de sesión, confirmación de correo y recuperación de contraseña. El cliente de navegador usa la clave publishable; la autorización de filas se delega siempre a RLS.

## Modelo que consume la aplicación

El adaptador actual (`src/lib/data/supabase/supabase-repository.ts`) consulta `restaurants`, `restaurant_members`, `zones`, `tables`, `customers`, `reservations` y `opening_hours`, y llama a las RPC `create_restaurant`, `list_restaurant_team`, `add_member_by_email`, `set_member_role`, `remove_member` y `replace_opening_hours`. Las políticas deben restringir cada fila por membresía y rol del restaurante. Las escrituras de equipo y restaurante se validan además en funciones SQL.

La clave activa del restaurante guardada en `localStorage` solo recuerda una preferencia de interfaz. No concede acceso: cada consulta queda limitada por RLS y los permisos de rol se vuelven a comprobar en el servidor.

## Estado del esquema incluido

Este paquete no contiene una migración inicial completa. Los cuatro ficheros de `supabase/migrations/` son cambios incrementales sobre un esquema preexistente. Además, [`schema.sql`](schema.sql) está marcado como borrador y no coincide con el contrato usado por la app: por ejemplo, define `dining_tables`/columnas `date` y `time`, mientras que el adaptador usa `tables`/`reservation_date` y `start_time`/`end_time`. **No apliques ese borrador ni ejecutes las migraciones sobre una base vacía o de producción sin comparar antes el esquema real.**

Antes de un despliegue independiente, exporta el esquema del proyecto existente con Supabase CLI, comprueba que los tipos generados en `src/integrations/supabase/types.ts` y el adaptador correspondan a ese esquema, y prepara una migración inicial verificada para cualquier entorno nuevo. No se ha modificado la base de datos durante esta migración del frontend.

## Desarrollo local

1. Copia `.env.example` a `.env.local` y añade URL y clave publishable del proyecto.
2. En Supabase Auth, configura el envío de correo y las URL permitidas del entorno local y de producción. Los callbacks de la app son `/auth` y `/restablecer`.
3. Inicia con `npm run dev`.
4. Para aislar pruebas de autorización, usa un proyecto Supabase de pruebas independiente. `scripts/verify-tenant-isolation.ts` crea cuentas y datos y requiere una clave de servicio; no lo ejecutes en producción.

Las claves `service_role` solo pueden residir en entornos de servidor o en herramientas locales seguras, nunca en variables `VITE_*`, el HTML o el bundle del navegador.

## Agenda de citas (estética y otros) — borrador

`supabase/migrations/drafts/20261227120000_piloto_agenda_nichos.sql` (no aplicado) añade `restaurants.niche`
(`restaurantes` | `estetica` | `otros`), las tablas `services`, `professionals` y `appointments`
(con RLS igual que `reservations`, trigger de mismo negocio y exclusión de solapes por profesional) y la
función `create_business(_name, _niche, …)`. La app funciona sin aplicarlo: sin la columna `niche`
todo negocio se trata como restaurante. Tras aplicarlo, regenerar `src/integrations/supabase/types.ts`
y quitar el cliente sin tipos de `src/lib/data/supabase/agenda.ts`.
