-- 3.1 Permisos ---------------------------------------------------------------
revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain on tables from anon, authenticated;

grant select, update                 on public.restaurants         to authenticated;
grant select                         on public.restaurant_members  to authenticated;
grant select, insert, update, delete on public.customers           to authenticated;
grant select, insert, update, delete on public.reservations        to authenticated;
grant select, insert, delete         on public.reservation_tables  to authenticated;
grant select, insert, update, delete on public.zones               to authenticated;
grant select, insert, update, delete on public.tables              to authenticated;
grant select, insert, update, delete on public.opening_hours       to authenticated;
grant all on all tables in schema public to service_role;

revoke execute on function public.is_restaurant_member(uuid), public.is_restaurant_admin(uuid) from public, anon;
grant  execute on function public.is_restaurant_member(uuid), public.is_restaurant_admin(uuid) to authenticated, service_role;

revoke execute on function public.sync_reservation_allocations(), public.sync_reservation_table_slot()
  from public, anon, authenticated;

-- Funciones antiguas sin trigger asociado (la restricción de exclusión ya cubre los solapes)
drop function if exists public.check_reservation_table_availability();
drop function if exists public.check_reservation_update_availability();

-- 3.2 Integridad entre restaurantes ------------------------------------------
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

-- 3.3 Alta de restaurante + propietario --------------------------------------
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

-- 3.4 Equipo -------------------------------------------------------------------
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

create or replace function public.add_member_by_email(_restaurant uuid, _email text, _role text default 'staff')
returns uuid language plpgsql security definer set search_path = '' as $$
declare caller_role text; v_user uuid; v_id uuid;
begin
  if _role not in ('owner', 'admin', 'staff') then raise exception 'Rol no válido'; end if;
  select role into caller_role from public.restaurant_members
   where restaurant_id = _restaurant and user_id = auth.uid();
  if caller_role is null or caller_role = 'staff' then raise exception 'Sin permiso'; end if;
  if caller_role = 'admin' and _role <> 'staff' then
    raise exception 'Solo un propietario puede añadir administradores y propietarios';
  end if;
  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(_email)) limit 1;
  if v_user is null then
    raise exception 'No hay ninguna cuenta con ese correo. Pide a la persona que se registre primero.';
  end if;
  if exists (select 1 from public.restaurant_members
             where restaurant_id = _restaurant and user_id = v_user) then
    raise exception 'Esta persona ya forma parte del equipo';
  end if;
  insert into public.restaurant_members (restaurant_id, user_id, role)
  values (_restaurant, v_user, _role) returning id into v_id;
  return v_id;
end $$;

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

revoke execute on function public.list_restaurant_team(uuid), public.add_member_by_email(uuid, text, text),
  public.set_member_role(uuid, text), public.remove_member(uuid) from public, anon;
grant  execute on function public.list_restaurant_team(uuid), public.add_member_by_email(uuid, text, text),
  public.set_member_role(uuid, text), public.remove_member(uuid) to authenticated;

-- Horarios: guardar la semana completa de forma atómica (respeta RLS del usuario)
create or replace function public.replace_opening_hours(_restaurant uuid, _hours jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_restaurant_admin(_restaurant) then raise exception 'Sin permiso'; end if;
  if jsonb_typeof(_hours) <> 'array' or jsonb_array_length(_hours) > 50 then
    raise exception 'Horario no válido';
  end if;
  delete from public.opening_hours where restaurant_id = _restaurant;
  insert into public.opening_hours (restaurant_id, weekday, opens_at, closes_at, closed)
  select _restaurant, (h->>'weekday')::int, (h->>'opens_at')::time, (h->>'closes_at')::time, false
  from jsonb_array_elements(_hours) h;
end $$;
revoke execute on function public.replace_opening_hours(uuid, jsonb) from public, anon;
grant  execute on function public.replace_opening_hours(uuid, jsonb) to authenticated;

comment on column public.opening_hours.weekday is '0 = lunes … 6 = domingo';

-- 3.5 A: notas de cliente
alter table public.customers add column notes text not null default '';

-- 3.5 B: estado "en mesa"
alter table public.reservations drop constraint reservations_status_check;
alter table public.reservations add constraint reservations_status_check
  check (status in ('pending', 'confirmed', 'seated', 'cancelled', 'completed', 'no_show'));
alter table public.reservation_tables drop constraint reservation_tables_no_overlapping;
alter table public.reservation_tables add constraint reservation_tables_no_overlapping
  exclude using gist (table_id with =,
    tsrange(reservation_date + start_time, reservation_date + end_time, '[)') with &&)
  where (status in ('pending', 'confirmed', 'seated'));