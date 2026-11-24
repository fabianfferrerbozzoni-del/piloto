alter table public.reservations drop constraint reservations_source_check;
alter table public.reservations add constraint reservations_source_check
  check (source in ('manual', 'phone', 'whatsapp', 'web', 'email', 'walk_in', 'platform', 'other'));