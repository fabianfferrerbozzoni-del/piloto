-- PILOTO: guardar cliente y reserva en un solo paso (atómico).
-- BORRADOR: NO aplicado en producción. Revisar contra el esquema real antes de ejecutarlo.
--
-- Qué resuelve: hoy la web guarda primero el cliente y después la reserva, en dos
-- llamadas. Si la segunda falla, la web intenta deshacer la primera, pero no está
-- garantizado. Esta función hace las dos cosas dentro de una única transacción:
-- o se guardan ambas, o no se guarda ninguna.
--
-- Seguridad: SECURITY INVOKER. Se ejecuta con los permisos de quien la llama, así que la
-- RLS existente sigue aislando por restaurante y por rol. No usa funciones piloto_*
-- (que son SECURITY DEFINER solo para service_role).
--
-- Canales: solo acepta los valores del check de producción (manual, phone, whatsapp,
-- telegram). 'phone' queda admitido para la web y para la futura toma de reservas por
-- teléfono desde n8n (con service_role la RLS no aplica, pero las comprobaciones de
-- esta función sí).
--
-- Nota para n8n/teléfono: el motor de reservas del bot en el borrador
-- 20261127120000_piloto_whatsapp_identity.sql solo acepta p_source IN ('telegram',
-- 'whatsapp'). Cuando se añada el canal teléfono en n8n habrá que ampliar ese check a
-- 'phone' (cambio aparte, no incluido aquí).
--
-- Reglas que aplica (las mismas que la web, src/lib/domain/rules.ts):
--   * una reserva activa (pending, confirmed, seated) necesita mesa;
--   * si la reserva es nueva o cambia fecha/hora, debe caber en un turno de apertura;
--   * los solapes de mesa los sigue rechazando la restricción existente (23P01).

BEGIN;

CREATE OR REPLACE FUNCTION public.save_reservation_with_customer(
  _restaurant uuid,
  _reservation_id uuid,
  _customer_id uuid,          -- cliente actual de la reserva al editar; NULL para buscar por teléfono
  _customer_name text,
  _customer_phone text,
  _customer_email text,
  _reservation_date date,
  _start_time time without time zone,
  _end_time time without time zone,
  _party_size integer,
  _table_id uuid,
  _status text,
  _source text,
  _notes text
)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_name text := nullif(btrim(_customer_name), '');
  v_phone text := nullif(btrim(_customer_phone), '');
  v_email text := nullif(btrim(_customer_email), '');
  v_phone_key text := regexp_replace(coalesce(_customer_phone, ''), '[^0-9+]', '', 'g');
  v_customer_id uuid;
  v_existing public.reservations%ROWTYPE;
  v_result public.reservations%ROWTYPE;
BEGIN
  IF _source IS NULL OR _source NOT IN ('manual', 'phone', 'whatsapp', 'telegram') THEN
    RAISE EXCEPTION 'Canal de reserva no válido.' USING ERRCODE = 'P0001';
  END IF;
  IF v_name IS NULL THEN
    RAISE EXCEPTION 'Indica el nombre del cliente.' USING ERRCODE = 'P0001';
  END IF;
  IF _status IN ('pending', 'confirmed', 'seated') AND _table_id IS NULL THEN
    RAISE EXCEPTION 'Elige una mesa. Una reserva activa sin mesa bloquea las reservas por chat.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_existing
  FROM public.reservations
  WHERE id = _reservation_id AND restaurant_id = _restaurant;

  -- Horario: solo si la reserva es nueva o cambia de franja, y no está cancelada.
  IF _status <> 'cancelled'
     AND (v_existing.id IS NULL
          OR v_existing.reservation_date <> _reservation_date
          OR v_existing.start_time <> _start_time
          OR v_existing.end_time <> _end_time)
     AND NOT EXISTS (
       SELECT 1 FROM public.opening_hours h
       WHERE h.restaurant_id = _restaurant
         AND h.weekday = extract(isodow FROM _reservation_date)::integer - 1
         AND h.closed IS FALSE
         AND _start_time >= h.opens_at
         AND _end_time <= h.closes_at
     ) THEN
    RAISE EXCEPTION 'Fuera del horario de apertura de ese día.' USING ERRCODE = 'P0001';
  END IF;

  -- Cliente: el actual de la reserva, o uno existente con el mismo teléfono, o uno nuevo.
  IF _customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET name = v_name,
        phone = v_phone,
        email = coalesce(v_email, email)
    WHERE id = _customer_id AND restaurant_id = _restaurant
    RETURNING id INTO v_customer_id;
  END IF;

  IF v_customer_id IS NULL AND length(v_phone_key) >= 6 THEN
    SELECT c.id INTO v_customer_id
    FROM public.customers c
    WHERE c.restaurant_id = _restaurant
      AND regexp_replace(coalesce(c.phone, ''), '[^0-9+]', '', 'g') = v_phone_key
    ORDER BY c.created_at
    LIMIT 1;
    IF v_customer_id IS NOT NULL THEN
      UPDATE public.customers SET name = v_name WHERE id = v_customer_id;
    END IF;
  END IF;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (restaurant_id, name, phone, email, notes)
    VALUES (_restaurant, v_name, v_phone, v_email, '')
    RETURNING id INTO v_customer_id;
  END IF;

  -- Reserva: alta o modificación en la misma transacción.
  INSERT INTO public.reservations (
    id, restaurant_id, customer_id, reservation_date, start_time, end_time,
    party_size, table_id, status, source, notes
  ) VALUES (
    coalesce(_reservation_id, gen_random_uuid()), _restaurant, v_customer_id,
    _reservation_date, _start_time, _end_time, _party_size, _table_id, _status, _source,
    nullif(_notes, '')
  )
  ON CONFLICT (id) DO UPDATE SET
    customer_id = EXCLUDED.customer_id,
    reservation_date = EXCLUDED.reservation_date,
    start_time = EXCLUDED.start_time,
    end_time = EXCLUDED.end_time,
    party_size = EXCLUDED.party_size,
    table_id = EXCLUDED.table_id,
    status = EXCLUDED.status,
    source = EXCLUDED.source,
    notes = EXCLUDED.notes
  WHERE public.reservations.restaurant_id = _restaurant
  RETURNING * INTO v_result;

  IF v_result.id IS NULL THEN
    RAISE EXCEPTION 'No tienes permiso para modificar esta reserva.' USING ERRCODE = '42501';
  END IF;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.save_reservation_with_customer(
  uuid, uuid, uuid, text, text, text, date, time, time, integer, uuid, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_reservation_with_customer(
  uuid, uuid, uuid, text, text, text, date, time, time, integer, uuid, text, text, text
) TO authenticated, service_role;

COMMIT;

-- Después de aplicarla (y regenerar src/integrations/supabase/types.ts), la web puede
-- cambiar `saveReservationWithCustomer` en src/lib/data/piloto-store.tsx para llamar a
-- esta RPC en lugar de hacer dos escrituras con deshacer manual.
