-- PILOTO · Agenda de citas para los nichos "estetica" y "otros"  (aplicado en producción el 2026-12-27)
--
-- Idea: el "negocio" sigue siendo una fila de public.restaurants (mismos miembros, roles,
-- clientes y RLS). Solo cambia su `niche`:
--   restaurantes -> reservas + mesas (como hasta ahora)
--   estetica | otros -> servicios + profesionales + citas (agenda)
-- Es aditivo: no toca filas existentes (todas quedan como 'restaurantes') y no cambia
-- create_restaurant. Antes de aplicarlo en producción, revisarlo contra el esquema real.

-- 1. Nicho del negocio ---------------------------------------------------------
alter table public.restaurants
  add column if not exists niche text not null default 'restaurantes'
  check (niche in ('restaurantes', 'estetica', 'otros'));

-- 2. Servicios (qué se ofrece: corte, manicura, revisión...) --------------------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  duration_min int not null default 30 check (duration_min between 5 and 480),
  price_cents int check (price_cents is null or price_cents >= 0),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index services_restaurant_idx on public.services (restaurant_id);

-- 3. Profesionales (quién atiende; opcional, la agenda también vale sin ellos) -----
create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index professionals_restaurant_idx on public.professionals (restaurant_id);

-- 4. Citas -------------------------------------------------------------------------
-- Mismos estados y canales (en inglés) que public.reservations.
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  professional_id uuid references public.professionals(id) on delete set null,
  appointment_date date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'confirmed'
    check (status in ('pending','confirmed','completed','cancelled','no_show')),
  source text not null default 'manual',
  notes text,
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  -- Un profesional no puede tener dos citas activas a la vez.
  constraint appointments_no_overlap exclude using gist (
    professional_id with =,
    tsrange(appointment_date + start_time, appointment_date + end_time) with &&
  ) where (professional_id is not null and status not in ('cancelled','no_show'))
);
create index appointments_restaurant_date_idx on public.appointments (restaurant_id, appointment_date);

-- 5. Integridad entre negocios: servicio, profesional y cliente deben ser del mismo negocio
create or replace function public.enforce_same_business_appointment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.customer_id is not null and not exists (
       select 1 from public.customers c where c.id = new.customer_id and c.restaurant_id = new.restaurant_id) then
    raise exception 'El cliente no pertenece a este negocio';
  end if;
  if new.service_id is not null and not exists (
       select 1 from public.services s where s.id = new.service_id and s.restaurant_id = new.restaurant_id) then
    raise exception 'El servicio no pertenece a este negocio';
  end if;
  if new.professional_id is not null and not exists (
       select 1 from public.professionals p where p.id = new.professional_id and p.restaurant_id = new.restaurant_id) then
    raise exception 'El profesional no pertenece a este negocio';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_same_business_appointment() from public, anon, authenticated;

create trigger trg_appointments_same_business
  before insert or update of customer_id, service_id, professional_id, restaurant_id on public.appointments
  for each row execute function public.enforce_same_business_appointment();

-- 6. Permisos y RLS (mismo patrón que reservations / zones) ------------------------------
grant select, insert, update, delete on public.services, public.professionals, public.appointments to authenticated;
grant all on public.services, public.professionals, public.appointments to service_role;

alter table public.services enable row level security;
alter table public.professionals enable row level security;
alter table public.appointments enable row level security;

-- Cualquier miembro lee; solo propietario/administrador cambia el catálogo.
create policy "members read services" on public.services for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy "admins write services" on public.services for all to authenticated
  using (public.is_restaurant_admin(restaurant_id)) with check (public.is_restaurant_admin(restaurant_id));

create policy "members read professionals" on public.professionals for select to authenticated
  using (public.is_restaurant_member(restaurant_id));
create policy "admins write professionals" on public.professionals for all to authenticated
  using (public.is_restaurant_admin(restaurant_id)) with check (public.is_restaurant_admin(restaurant_id));

-- Todo el equipo gestiona las citas del día a día.
create policy "members manage appointments" on public.appointments for all to authenticated
  using (public.is_restaurant_member(restaurant_id)) with check (public.is_restaurant_member(restaurant_id));

-- 7. Alta de un negocio con nicho --------------------------------------------------------
-- Envuelve create_restaurant (misma validación y alta del propietario) y fija el nicho.
create or replace function public.create_business(
  _name text, _niche text default 'restaurantes', _phone text default null,
  _email text default null, _address text default null, _timezone text default 'Europe/Madrid')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if _niche not in ('restaurantes', 'estetica', 'otros') then
    raise exception 'Tipo de negocio no válido';
  end if;
  v_id := public.create_restaurant(_name, _phone, _email, _address, _timezone);
  update public.restaurants set niche = _niche where id = v_id;
  return v_id;
end $$;
revoke execute on function public.create_business(text, text, text, text, text, text) from public, anon;
grant  execute on function public.create_business(text, text, text, text, text, text) to authenticated;
