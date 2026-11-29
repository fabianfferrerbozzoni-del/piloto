alter table public.restaurants add column default_duration_min integer not null default 90
  check (default_duration_min between 30 and 360);
alter table public.tables add column shape text not null default 'cuadrada'
  check (shape in ('redonda', 'cuadrada', 'rectangular'));
alter table public.zones add column sort_order integer not null default 0;