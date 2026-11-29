create or replace function public.enforce_same_restaurant()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'reservations' then
    if new.customer_id is not null and not exists (
         select 1 from public.customers c
         where c.id = new.customer_id and c.restaurant_id = new.restaurant_id) then
      raise exception 'El cliente no pertenece a este restaurante';
    end if;
  elsif tg_table_name = 'tables' then
    if new.zone_id is not null and not exists (
         select 1 from public.zones z
         where z.id = new.zone_id and z.restaurant_id = new.restaurant_id) then
      raise exception 'La zona no pertenece a este restaurante';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.enforce_same_restaurant() from public, anon, authenticated;