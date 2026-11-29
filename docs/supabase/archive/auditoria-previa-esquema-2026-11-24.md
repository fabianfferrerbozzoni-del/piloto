# Plan: conectar PILOTO a las 8 tablas existentes de Supabase

Solo es un plan. No se ha ejecutado nada que cambie la base de datos: únicamente consultas de lectura para auditarla.

## 1. Lo que he encontrado

### 1.1 Permisos de PostgreSQL (GRANT)

| Rol           | SELECT / INSERT / UPDATE / DELETE | TRUNCATE / REFERENCES / TRIGGER / MAINTAIN |
| ------------- | --------------------------------- | ------------------------------------------ |
| anon          | ninguno, en las 8 tablas          | **sí, en las 8 tablas**                    |
| authenticated | ninguno, en las 8 tablas          | **sí, en las 8 tablas**                    |
| service_role  | ninguno, en las 8 tablas          | sí                                         |

- Uso del esquema `public`: concedido a los tres roles.
- Privilegios por defecto del rol `postgres`: cada tabla nueva da `TRUNCATE/REFERENCES/TRIGGER/MAINTAIN` a anon y authenticated. De ahí viene lo anterior.
- **Consecuencia 1:** con sesión iniciada o sin ella, la app recibe `permission denied` (lo comprobé con una petición real: código 42501).
- **Consecuencia 2:** `service_role` tampoco puede leer ni escribir, así que cualquier código de servidor con privilegios también fallaría.
- **Riesgo:** `TRUNCATE` ignora las reglas RLS. Hoy no se puede usar desde la API pública, pero conviene retirarlo a anon y authenticated.
- Funciones: `is_restaurant_member`, `is_restaurant_admin` y las 4 funciones de trigger se pueden ejecutar por `anon`. Es inofensivo (sin sesión devuelven falso), pero conviene limitarlo.

### 1.2 Reglas RLS y funciones auxiliares

RLS está activado en las 8 tablas (sin FORCE; el dueño `postgres` las salta, que es lo que usan los triggers).

| Tabla                          | Leer                                            | Crear           | Editar      | Borrar      |
| ------------------------------ | ----------------------------------------------- | --------------- | ----------- | ----------- |
| restaurants                    | miembros                                        | **nadie**       | owner/admin | nadie       |
| restaurant_members             | la propia fila, o owner/admin del restaurante   | **nadie**       | **nadie**   | **nadie**   |
| customers                      | miembros                                        | miembros        | miembros    | miembros    |
| reservations                   | miembros                                        | miembros        | miembros    | miembros    |
| reservation_tables             | miembros (mesa y reserva del mismo restaurante) | miembros (ídem) | nadie       | miembros    |
| zones / tables / opening_hours | miembros                                        | owner/admin     | owner/admin | owner/admin |

- `is_restaurant_member(id)` / `is_restaurant_admin(id)`: SECURITY DEFINER, `search_path=''`, usan `auth.uid()`; admin = rol `owner` o `admin`. Están bien hechas y evitan la recursión de RLS.
- `sync_reservation_allocations` (trigger AFTER en reservations): crea, mueve o quita la fila en `reservation_tables` cuando cambia `table_id`, y copia fecha, horas y estado.
- `sync_reservation_table_slot` (trigger BEFORE en reservation_tables): valida que la mesa sea del mismo restaurante y esté activa, y copia fecha, horas y estado.
- Restricción de exclusión `reservation_tables_no_overlapping` (btree_gist): impide solapes de una mesa en estados `pending` o `confirmed`. Es la garantía real contra la doble reserva.
- `check_reservation_table_availability` y `check_reservation_update_availability` **no están asociadas a ningún trigger**: no se usan (las cubre la restricción de exclusión).

### 1.3 ¿Cada usuario solo accede a sus restaurantes?

Cuando se den los GRANT, sí para leer y escribir filas: toda regla filtra por pertenencia vía `restaurant_id`. Hay tres huecos de integridad entre restaurantes:

1. **`reservations.customer_id`**: un miembro del restaurante A puede asignar un cliente del B. No ve sus datos (RLS en customers lo impide), pero se mezclan relaciones entre restaurantes.
2. **`tables.zone_id`**: un admin de A puede asignar una mesa suya a una zona de B.
3. **Cambio de `restaurant_id` en un UPDATE**: un miembro de A y B puede mover filas entre ambos. Es aceptable: solo afecta a sus propios restaurantes.

`reservation_tables` sí está protegido: el trigger exige que mesa y reserva sean del mismo restaurante.

### 1.4 Operaciones que faltan

- **Registrar un restaurante y su propietario:** nadie puede insertar en `restaurants` ni en `restaurant_members`. Hace falta una operación atómica en la base de datos que cree el restaurante y la fila `owner` para `auth.uid()`.
- **Equipo:** no se puede añadir, cambiar de rol ni quitar miembros.
- **Nombres y correos del equipo:** `restaurant_members` solo guarda `user_id` y no existe tabla de perfiles. Un admin no puede ver el correo de sus compañeros.
- **Invitar a alguien que aún no tiene cuenta:** no hay tabla de invitaciones.
- **Guardar el horario semanal de una vez:** borrar e insertar desde el navegador no es atómico.

## 2. Adaptación de campos y estados (app ↔ esquema)

La app mantiene sus valores en español y la traducción se hace en una única capa de conversión.

**Reservas: estado** (`pending, confirmed, cancelled, completed, no_show`)

| App                   | BD                                                  |
| --------------------- | --------------------------------------------------- |
| pendiente             | pending                                             |
| confirmada            | confirmed                                           |
| cancelada             | cancelled                                           |
| completada            | completed                                           |
| no_presentada         | no_show                                             |
| **sentada (En mesa)** | **no existe**. Propuesta: añadir `seated` (ver 3.5) |

Sin `seated`, el plano no podría distinguir "ocupada" de "reservada".

**Reservas: canal** (`manual, phone, whatsapp, web, other`)

| App               | BD                           |
| ----------------- | ---------------------------- |
| telefono          | phone                        |
| whatsapp          | whatsapp                     |
| web               | web                          |
| presencial        | manual                       |
| email, plataforma | other (se pierde el detalle) |

Opcional: ampliar con `walk_in`, `email` y `platform`.

**Reservas: horas.** La app guarda hora y duración; la BD guarda `start_time` y `end_time`, con `end_time = start_time + duración`.

- ⚠ La restricción `end_time > start_time` impide reservas que pasen de medianoche (23:30 + 90 min). Propuesta inicial: limitar el fin a 23:59 y avisar en el formulario.

**Roles**

| App           | BD    |
| ------------- | ----- |
| propietario   | owner |
| administrador | admin |
| empleado      | staff |

Los permisos actuales de la app (`ROLE_PERMISSIONS`) coinciden con las reglas RLS. La única diferencia: en la BD un admin puede editar los datos del restaurante, igual que en la app.

**Restaurantes**

- `name`, `phone`, `email`, `address` coinciden.
- `timezone` (Europe/Madrid) se usará para calcular "hoy".
- Ciudad y web no existen: se quitan del formulario (la ciudad va dentro de la dirección).
- La duración habitual no existe: constante de 90 min en la app, o columna nueva (3.5).

**Zonas**

- No hay orden: se ordenan por nombre.
- El nombre es único por restaurante: se mostrará "Ya existe una zona con ese nombre".

**Mesas**

- No hay forma: se deduce de la capacidad (hasta 2 redonda, de 3 a 4 cuadrada, más de 4 rectangular), o columna nueva (3.5).
- `zone_id` puede ser nulo: el plano mostrará un grupo "Sin zona".

**Clientes**

- `phone` y `email` pueden ser nulos.
- **No hay notas**, y el documento de PILOTO las exige. Propuesta: añadir `notes` (3.5).
- Deduplicación por teléfono en la app; opcionalmente, índice único parcial.

**Horarios**

- No hay restricción de unicidad por día, así que **cada turno es una fila**: comida y cena son dos filas del mismo `weekday`.
- Día cerrado: una fila con `closed=true` (horas obligatorias, se guardan como 00:00–00:01) o ninguna fila. Propuesta: ninguna fila significa cerrado.
- Convención de `weekday`: propuesta **0 = lunes … 6 = domingo**, como la app, documentada con COMMENT.
- ⚠ `closes_at > opens_at` impide turnos que terminen después de medianoche.

**Mesas por reserva:** la app sigue con una mesa por reserva y escribe en `reservations.table_id`; el trigger mantiene `reservation_tables`. La app no escribe en `reservation_tables` directamente.

**Equipo:** sin invitaciones, "Pendiente de acceso" pasa a calcularse con `last_sign_in_at` del usuario, que se lee mediante una función segura (3.4).

## 3. SQL propuesto (para revisar; NO ejecutado)

Orden recomendado: 3.1 → 3.2 → 3.3 → 3.4 → 3.5 (lo opcional, según lo que decidas).

### 3.1 Permisos (imprescindible)

```sql
-- Retirar privilegios heredados peligrosos (TRUNCATE ignora RLS)
revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated;

-- Evitar que se repita en tablas futuras creadas por postgres
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;

-- Acceso de la app con sesión (RLS sigue filtrando fila a fila)
grant select, update                 on public.restaurants         to authenticated;
grant select                         on public.restaurant_members  to authenticated;
grant select, insert, update, delete on public.customers           to authenticated;
grant select, insert, update, delete on public.reservations        to authenticated;
grant select, insert, delete         on public.reservation_tables  to authenticated;
grant select, insert, update, delete on public.zones               to authenticated;
grant select, insert, update, delete on public.tables              to authenticated;
grant select, insert, update, delete on public.opening_hours       to authenticated;

-- Código de servidor con privilegios (solo invitaciones de equipo)
grant all on all tables in schema public to service_role;

-- anon: sin acceso a ninguna tabla (la app es solo para usuarios con sesión)

-- Funciones auxiliares: solo usuarios con sesión
revoke execute on function public.is_restaurant_member(uuid), public.is_restaurant_admin(uuid) from public, anon;
grant  execute on function public.is_restaurant_member(uuid), public.is_restaurant_admin(uuid) to authenticated, service_role;

-- Funciones de trigger: nadie necesita llamarlas directamente (los triggers siguen funcionando)
revoke execute on function public.sync_reservation_allocations(), public.sync_reservation_table_slot(),
  public.check_reservation_table_availability(), public.check_reservation_update_availability()
  from public, anon, authenticated;
```

### 3.2 Integridad entre restaurantes (recomendado)

```sql
create or replace function public.enforce_same_restaurant()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'reservations' and new.customer_id is not null then
    if not exists (select 1 from public.customers c
                   where c.id = new.customer_id and c.restaurant_id = new.restaurant_id) then
      raise exception 'El cliente no pertenece a este restaurante';
    end if;
  elsif tg_table_name = 'tables' and new.zone_id is not null then
    if not exists (select 1 from public.zones z
                   where z.id = new.zone_id and z.restaurant_id = new.restaurant_id) then
      raise exception 'La zona no pertenece a este restaurante';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.enforce_same_restaurant() from public, anon, authenticated;

create trigger trg_reservations_same_restaurant
  before insert or update of customer_id, restaurant_id on public.reservations
  for each row execute function public.enforce_same_restaurant();

create trigger trg_tables_same_restaurant
  before insert or update of zone_id, restaurant_id on public.tables
  for each row execute function public.enforce_same_restaurant();
```

### 3.3 Alta segura de restaurante y propietario (imprescindible)

La función usa siempre `auth.uid()`: nadie puede crear un restaurante a nombre de otra persona ni darse permisos en uno ajeno.

```sql
create or replace function public.create_restaurant(
  _name text, _phone text default null, _email text default null,
  _address text default null, _timezone text default 'Europe/Madrid')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión'; end if;
  if coalesce(btrim(_name), '') = '' or length(_name) > 120 then
    raise exception 'El nombre del restaurante no es válido';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = _timezone) then
    raise exception 'Zona horaria no válida';
  end if;
  -- límite anti-abuso: máximo 10 restaurantes como propietario
  if (select count(*) from public.restaurant_members
      where user_id = v_uid and role = 'owner') >= 10 then
    raise exception 'Has alcanzado el máximo de restaurantes';
  end if;

  insert into public.restaurants (name, phone, email, address, timezone)
  values (btrim(_name), nullif(btrim(_phone), ''), nullif(btrim(_email), ''),
          nullif(btrim(_address), ''), _timezone)
  returning id into v_id;

  insert into public.restaurant_members (restaurant_id, user_id, role)
  values (v_id, v_uid, 'owner');

  return v_id;
end $$;
revoke execute on function public.create_restaurant(text, text, text, text, text) from public, anon;
grant  execute on function public.create_restaurant(text, text, text, text, text) to authenticated;
```

### 3.4 Gestión del equipo (necesario para Configuración › Equipo)

Reglas:

- Un owner gestiona a todos.
- Un admin solo gestiona `staff` y no puede ascender a nadie a admin ni a owner.
- Nunca se puede quedar un restaurante sin owner.

```sql
-- Equipo con correo y último acceso (solo owner/admin)
create or replace function public.list_restaurant_team(_restaurant uuid)
returns table (member_id uuid, user_id uuid, email text, role text,
               created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_restaurant_admin(_restaurant) then raise exception 'Sin permiso'; end if;
  return query
    select m.id, m.user_id, u.email::text, m.role, m.created_at, u.last_sign_in_at
    from public.restaurant_members m join auth.users u on u.id = m.user_id
    where m.restaurant_id = _restaurant order by m.created_at;
end $$;

-- Cambiar rol
create or replace function public.set_member_role(_member uuid, _role text)
returns void language plpgsql security definer set search_path = '' as $$
declare m record; caller_role text;
begin
  if _role not in ('owner', 'admin', 'staff') then raise exception 'Rol no válido'; end if;
  select * into m from public.restaurant_members where id = _member;
  if not found then raise exception 'Miembro no encontrado'; end if;
  select role into caller_role from public.restaurant_members
   where restaurant_id = m.restaurant_id and user_id = auth.uid();
  if caller_role is null or caller_role = 'staff' then raise exception 'Sin permiso'; end if;
  if caller_role = 'admin' and (m.role <> 'staff' or _role <> 'staff') then
    raise exception 'Solo un propietario puede gestionar administradores y propietarios';
  end if;
  if m.role = 'owner' and _role <> 'owner' and (select count(*) from public.restaurant_members
       where restaurant_id = m.restaurant_id and role = 'owner') = 1 then
    raise exception 'El restaurante debe tener al menos un propietario';
  end if;
  update public.restaurant_members set role = _role where id = _member;
end $$;

-- Quitar miembro (o abandonar el restaurante uno mismo)
create or replace function public.remove_member(_member uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare m record; caller_role text;
begin
  select * into m from public.restaurant_members where id = _member;
  if not found then raise exception 'Miembro no encontrado'; end if;
  select role into caller_role from public.restaurant_members
   where restaurant_id = m.restaurant_id and user_id = auth.uid();
  if caller_role is null then raise exception 'Sin permiso'; end if;
  if m.user_id <> auth.uid() then
    if caller_role = 'staff' or (caller_role = 'admin' and m.role <> 'staff') then
      raise exception 'Sin permiso';
    end if;
  end if;
  if m.role = 'owner' and (select count(*) from public.restaurant_members
       where restaurant_id = m.restaurant_id and role = 'owner') = 1 then
    raise exception 'El restaurante debe tener al menos un propietario';
  end if;
  delete from public.restaurant_members where id = _member;
end $$;

revoke execute on function public.list_restaurant_team(uuid), public.set_member_role(uuid, text),
  public.remove_member(uuid) from public, anon;
grant  execute on function public.list_restaurant_team(uuid), public.set_member_role(uuid, text),
  public.remove_member(uuid) to authenticated;
```

**Añadir miembros**: función de servidor de la app (no SQL):

1. Verifica la sesión del usuario.
2. Comprueba `is_restaurant_admin` con el cliente del propio usuario y que su rol permite el rol pedido.
3. Con `service_role`, invita por correo (`auth.admin.inviteUserByEmail`) o localiza al usuario existente.
4. Inserta la fila en `restaurant_members`.

Requiere que tu Supabase tenga configurado el envío de correos.

### 3.5 Cambios de esquema (decisión tuya)

```sql
-- A. Notas de cliente (el documento de PILOTO las exige)
alter table public.customers add column notes text not null default '';

-- B. Estado "en mesa" para el plano (la tabla está vacía: sin riesgo)
alter table public.reservations drop constraint reservations_status_check;
alter table public.reservations add constraint reservations_status_check
  check (status in ('pending', 'confirmed', 'seated', 'cancelled', 'completed', 'no_show'));
alter table public.reservation_tables drop constraint reservation_tables_no_overlapping;
alter table public.reservation_tables add constraint reservation_tables_no_overlapping
  exclude using gist (table_id with =,
    tsrange(reservation_date + start_time, reservation_date + end_time, '[)') with &&)
  where (status in ('pending', 'confirmed', 'seated'));

-- C. (opcional) Más canales
alter table public.reservations drop constraint reservations_source_check;
alter table public.reservations add constraint reservations_source_check
  check (source in ('manual', 'phone', 'whatsapp', 'web', 'email', 'walk_in', 'platform', 'other'));

-- D. (opcional) Duración habitual, forma de mesa y orden de zonas
alter table public.restaurants add column default_duration_min int not null default 90;
alter table public.tables      add column shape text not null default 'cuadrada'
  check (shape in ('redonda', 'cuadrada', 'rectangular'));
alter table public.zones       add column sort_order int not null default 0;

-- E. Documentar convención de días
comment on column public.opening_hours.weekday is '0 = lunes … 6 = domingo';
```

Las funciones sin usar `check_reservation_*_availability` también comparan solo `pending` y `confirmed`. Con B convendría borrarlas o actualizarlas; propongo borrarlas, porque la restricción de exclusión ya cubre los solapes.

## 4. Comprobación de aislamiento (tras aplicar 3.1–3.3)

Script de prueba en una transacción que se deshace al final:

- Dos usuarios de prueba, A y B, con un restaurante cada uno creado con `create_restaurant`.
- Se simula a cada usuario con `set local role authenticated` y `set local request.jwt.claims`.

Comprobaciones:

1. A lee 0 filas del restaurante de B en las 8 tablas.
2. A no puede insertar reservas, clientes ni zonas en el restaurante de B (error RLS).
3. A no puede asignar a su reserva un cliente de B (error del trigger 3.2).
4. Un `staff` de A no puede crear zonas, mesas u horarios, ni editar el restaurante.
5. Dos reservas solapadas en la misma mesa: la segunda falla (código 23P01).
6. Un usuario sin sesión (`anon`) recibe `permission denied` en todo.

## 5. Cambios en la app (después de aprobar el SQL)

1. **Inicio de sesión**
   - Página `/auth` con correo y contraseña: entrar, registrarse y recuperar contraseña.
   - Las pantallas actuales pasan a la zona protegida `_authenticated`.
   - Sin sesión, la app redirige a `/auth`.
2. **Alta guiada**
   - Si el usuario no pertenece a ningún restaurante, ve "Crea tu restaurante", que llama a `create_restaurant`.
3. **Restaurante activo**
   - Se cargan las pertenencias del usuario.
   - Si hay varias, aparece un selector en el menú lateral.
   - El restaurante elegido se recuerda solo como preferencia; la seguridad la impone RLS.
4. **`createSupabaseRepository(restaurantId)`**
   - Implementa `PilotoRepository` con el cliente del navegador (RLS como el usuario).
   - Conversión en `src/lib/data/supabase/mappers.ts`.
   - Reservas cargadas por ventana de fechas (−90 / +180 días, paginadas; Supabase devuelve como mucho 1000 filas por consulta).
5. **Permisos en la interfaz**
   - El rol del usuario (`owner`, `admin` o `staff`) se pasa a `can()`.
   - Se ocultan las acciones que RLS rechazaría.
   - La configuración queda en solo lectura para el personal.
6. **Mensajes de error**
   - 23P01 → "La mesa ya está reservada en ese horario".
   - 42501 → "No tienes permiso".
   - Los mensajes de los triggers se muestran tal cual (ya están en español).
7. **Equipo**: lista con `list_restaurant_team`, cambios con `set_member_role` y `remove_member`, invitaciones con la función de servidor.
8. **Se retira el guardado en el navegador** del flujo principal.
9. **Tests** de las conversiones (estados, canales, roles, cálculo de `end_time`, límite de medianoche) y de las reglas existentes.

## 6. Decisiones pendientes

1. ¿Aplicamos 3.5-A (notas de cliente) y 3.5-B (estado "en mesa")? Recomendado: sí.
2. ¿Ampliamos los canales (3.5-C) o usamos "other" para correo y plataformas?
3. ¿Añadimos duración, forma de mesa y orden de zonas (3.5-D) o lo resolvemos en la app?
4. ¿0 = lunes para `weekday`?
5. ¿Las invitaciones de equipo se envían por correo desde tu Supabase (necesita SMTP configurado)?
