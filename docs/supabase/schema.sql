-- PILOTO · Multi-tenant schema (draft, not applied)
-- Every tenant-owned table carries restaurant_id; RLS restricts rows to members of that restaurant.
-- Columns mirror src/lib/domain/types.ts (camelCase in the app, snake_case here).

create type public.app_role as enum ('propietario', 'administrador', 'empleado');
create type public.reservation_status as enum ('pendiente', 'confirmada', 'sentada', 'completada', 'cancelada', 'no_presentada');
create type public.reservation_channel as enum ('telefono', 'web', 'presencial', 'whatsapp', 'email', 'plataforma');
create type public.table_shape as enum ('redonda', 'cuadrada', 'rectangular');

-- Tenants -----------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  address text not null default '',
  city text not null default '',
  phone text not null default '',
  email text not null default '',
  website text not null default '',
  default_duration_min int not null default 90 check (default_duration_min between 30 and 360),
  created_at timestamptz not null default now()
);

-- Roles live in their own table (never on a profile row) to avoid privilege escalation.
create table public.restaurant_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (restaurant_id, user_id)
);

create table public.restaurant_invitations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  email text not null,
  role public.app_role not null default 'empleado',
  created_at timestamptz not null default now(),
  unique (restaurant_id, email)
);

-- Helpers (security definer avoids recursive RLS on restaurant_members) ----
create or replace function public.is_member(_restaurant uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.restaurant_members
                 where restaurant_id = _restaurant and user_id = auth.uid())
$$;

create or replace function public.has_restaurant_role(_restaurant uuid, _roles public.app_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.restaurant_members
                 where restaurant_id = _restaurant and user_id = auth.uid() and role = any(_roles))
$$;

-- Operations --------------------------------------------------------------
create table public.zones (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  sort_order int not null default 0
);

create table public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  name text not null,
  capacity int not null check (capacity between 1 and 40),
  shape public.table_shape not null default 'cuadrada',
  active boolean not null default true
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  phone text not null,
  email text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (restaurant_id, phone)
);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  date date not null,
  time time not null,
  duration_min int not null default 90,
  party_size int not null check (party_size between 1 and 200),
  table_id uuid references public.dining_tables(id) on delete set null,
  status public.reservation_status not null default 'confirmada',
  channel public.reservation_channel not null default 'telefono',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reservations_restaurant_date_idx on public.reservations (restaurant_id, date);

create table public.opening_hours (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = lunes
  closed boolean not null default true,
  shifts jsonb not null default '[]'::jsonb,                  -- [{ "start": "13:00", "end": "16:00" }]
  primary key (restaurant_id, weekday)
);

-- Grants ------------------------------------------------------------------
grant select, insert, update, delete on
  public.restaurants, public.restaurant_members, public.restaurant_invitations,
  public.zones, public.dining_tables, public.customers, public.reservations, public.opening_hours
  to authenticated;
grant all on
  public.restaurants, public.restaurant_members, public.restaurant_invitations,
  public.zones, public.dining_tables, public.customers, public.reservations, public.opening_hours
  to service_role;

-- Row-level security --------------------------------------------------------
alter table public.restaurants enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.restaurant_invitations enable row level security;
alter table public.zones enable row level security;
alter table public.dining_tables enable row level security;
alter table public.customers enable row level security;
alter table public.reservations enable row level security;
alter table public.opening_hours enable row level security;

-- restaurants: members read; owners/admins edit. Creation happens in a server function
-- that also inserts the creator as 'propietario'.
create policy "members read restaurant" on public.restaurants for select to authenticated using (public.is_member(id));
create policy "admins update restaurant" on public.restaurants for update to authenticated
  using (public.has_restaurant_role(id, array['propietario','administrador']::public.app_role[]));

-- members: everyone in the restaurant sees the team; admins manage employees; owners manage everyone.
create policy "members read team" on public.restaurant_members for select to authenticated using (public.is_member(restaurant_id));
create policy "owners manage members" on public.restaurant_members for all to authenticated
  using (public.has_restaurant_role(restaurant_id, array['propietario']::public.app_role[]))
  with check (public.has_restaurant_role(restaurant_id, array['propietario']::public.app_role[]));
create policy "admins manage employees" on public.restaurant_members for all to authenticated
  using (role = 'empleado' and public.has_restaurant_role(restaurant_id, array['administrador']::public.app_role[]))
  with check (role = 'empleado' and public.has_restaurant_role(restaurant_id, array['administrador']::public.app_role[]));

create policy "admins manage invitations" on public.restaurant_invitations for all to authenticated
  using (public.has_restaurant_role(restaurant_id, array['propietario','administrador']::public.app_role[]))
  with check (public.has_restaurant_role(restaurant_id, array['propietario','administrador']::public.app_role[]));

-- floor & hours: members read; owners/admins write.
create policy "members read zones" on public.zones for select to authenticated using (public.is_member(restaurant_id));
create policy "admins write zones" on public.zones for all to authenticated
  using (public.has_restaurant_role(restaurant_id, array['propietario','administrador']::public.app_role[]))
  with check (public.has_restaurant_role(restaurant_id, array['propietario','administrador']::public.app_role[]));

create policy "members read tables" on public.dining_tables for select to authenticated using (public.is_member(restaurant_id));
create policy "admins write tables" on public.dining_tables for all to authenticated
  using (public.has_restaurant_role(restaurant_id, array['propietario','administrador']::public.app_role[]))
  with check (public.has_restaurant_role(restaurant_id, array['propietario','administrador']::public.app_role[]));

create policy "members read hours" on public.opening_hours for select to authenticated using (public.is_member(restaurant_id));
create policy "admins write hours" on public.opening_hours for all to authenticated
  using (public.has_restaurant_role(restaurant_id, array['propietario','administrador']::public.app_role[]))
  with check (public.has_restaurant_role(restaurant_id, array['propietario','administrador']::public.app_role[]));

-- day-to-day: every member (including empleados) manages customers and reservations.
create policy "members manage customers" on public.customers for all to authenticated
  using (public.is_member(restaurant_id)) with check (public.is_member(restaurant_id));
create policy "members manage reservations" on public.reservations for all to authenticated
  using (public.is_member(restaurant_id)) with check (public.is_member(restaurant_id));
