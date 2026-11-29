-- PILOTO: identidad Telegram y operaciones de reservas protegidas.
-- PREPARACIÓN ÚNICAMENTE: no ejecutar hasta revisar el esquema y autorizarlo.
-- Restaurante de pruebas: Demo 1 (UUID fijado en el workflow existente).
-- Requiere que public.piloto_create_reservation_atomic ya esté instalada.

BEGIN;

-- The project already enforces table overlap on reservation_tables. The
-- existing sync trigger mirrors reservations.table_id/date/time/status there;
-- verify that constraint instead of installing a duplicate exclusion here.
DO $constraint_check$
DECLARE
  v_definition text;
BEGIN
  SELECT pg_get_constraintdef(c.oid) INTO v_definition
  FROM pg_constraint c
  WHERE c.conname = 'reservation_tables_no_overlapping'
    AND c.conrelid = 'public.reservation_tables'::regclass
    AND c.contype = 'x';

  IF v_definition IS NULL
     OR position('pending' IN lower(v_definition)) = 0
     OR position('confirmed' IN lower(v_definition)) = 0
     OR position('seated' IN lower(v_definition)) = 0 THEN
    RAISE EXCEPTION 'Falta reservation_tables_no_overlapping con los estados pending, confirmed y seated; revisar el esquema antes de instalar PILOTO.';
  END IF;
END
$constraint_check$;

-- Normaliza teléfonos españoles de Demo 1 para comparar el contacto de Telegram
-- con registros guardados como +34..., 0034..., o los nueve dígitos nacionales.
CREATE OR REPLACE FUNCTION public.piloto_normalize_phone(p_phone text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, pg_temp
AS $$
  WITH digits AS (
    SELECT regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g') AS value
  )
  SELECT CASE
    WHEN value = '' THEN NULL
    WHEN left(value, 4) = '0034' THEN substr(value, 3)
    WHEN left(value, 2) = '00' THEN substr(value, 3)
    WHEN length(value) = 9 THEN '34' || value
    ELSE value
  END
  FROM digits;
$$;

CREATE TABLE IF NOT EXISTS public.restaurant_customer_telegram_links (
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  telegram_user_id bigint NOT NULL CHECK (telegram_user_id > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (restaurant_id, telegram_user_id),
  UNIQUE (restaurant_id, customer_id)
);

ALTER TABLE public.restaurant_customer_telegram_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.restaurant_customer_telegram_links FROM PUBLIC, anon, authenticated;

-- Called only for a private Telegram message.contact. Both Telegram user IDs
-- must match; an existing user's association is never silently reassigned.
CREATE OR REPLACE FUNCTION public.piloto_link_telegram_contact(
  p_restaurant_id uuid,
  p_telegram_user_id bigint,
  p_contact_user_id bigint,
  p_phone text,
  p_customer_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_phone text := public.piloto_normalize_phone(p_phone);
  v_customer_id uuid;
  v_customer_name text := coalesce(nullif(btrim(p_customer_name), ''), 'Cliente Telegram');
  v_existing_phone text;
  v_count integer;
BEGIN
  IF p_restaurant_id IS NULL OR p_telegram_user_id IS NULL OR p_telegram_user_id <= 0
     OR p_contact_user_id IS NULL OR p_contact_user_id <> p_telegram_user_id
     OR v_phone IS NULL THEN
    RETURN jsonb_build_object('success', false, 'action', 'link_telegram_contact',
      'verified', false, 'reason', 'Comparte tu propio contacto desde una conversación privada.');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(
    'piloto-telegram:' || p_restaurant_id::text || ':' || v_phone, 0));

  SELECT l.customer_id, public.piloto_normalize_phone(c.phone)
    INTO v_customer_id, v_existing_phone
  FROM public.restaurant_customer_telegram_links l
  JOIN public.customers c ON c.id = l.customer_id AND c.restaurant_id = l.restaurant_id
  WHERE l.restaurant_id = p_restaurant_id AND l.telegram_user_id = p_telegram_user_id
  FOR UPDATE OF l;

  IF v_customer_id IS NOT NULL THEN
    IF v_existing_phone = v_phone THEN
      RETURN jsonb_build_object('success', true, 'action', 'link_telegram_contact',
        'verified', true, 'reason', 'Contacto verificado.');
    END IF;
    RETURN jsonb_build_object('success', false, 'action', 'link_telegram_contact',
      'verified', false, 'reason', 'Esta cuenta ya está vinculada a otro teléfono. Contacta con el restaurante.');
  END IF;

  SELECT count(*), min(c.id::text)::uuid
    INTO v_count, v_customer_id
  FROM public.customers c
  WHERE c.restaurant_id = p_restaurant_id
    AND public.piloto_normalize_phone(c.phone) = v_phone;

  IF v_count > 1 THEN
    RETURN jsonb_build_object('success', false, 'action', 'link_telegram_contact',
      'verified', false, 'reason', 'No se pudo vincular el teléfono de forma inequívoca. Contacta con el restaurante.');
  END IF;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (restaurant_id, name, phone)
    VALUES (p_restaurant_id, v_customer_name, '+' || v_phone)
    RETURNING id INTO v_customer_id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.restaurant_customer_telegram_links l
    WHERE l.restaurant_id = p_restaurant_id AND l.customer_id = v_customer_id
  ) THEN
    RETURN jsonb_build_object('success', false, 'action', 'link_telegram_contact',
      'verified', false, 'reason', 'Este cliente ya está vinculado a otra cuenta Telegram. Contacta con el restaurante.');
  END IF;

  INSERT INTO public.restaurant_customer_telegram_links
    (restaurant_id, customer_id, telegram_user_id)
  VALUES (p_restaurant_id, v_customer_id, p_telegram_user_id);

  RETURN jsonb_build_object('success', true, 'action', 'link_telegram_contact',
    'verified', true, 'reason', 'Contacto verificado.');
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'action', 'link_telegram_contact',
      'verified', false, 'reason', 'El cliente o la cuenta Telegram ya está vinculado a otra persona.');
END;
$function$;

-- Fail before installing the Telegram wrapper if the existing atomic RPC does
-- not have the signature used by the previously working workflow.
DO $rpc_signature$
DECLARE
  v_rpc regprocedure := to_regprocedure(
    'public.piloto_create_reservation_atomic(uuid,date,time without time zone,integer,integer,text,text,text)'
  );
  v_arg_names text[];
BEGIN
  IF v_rpc IS NULL THEN
    RAISE EXCEPTION 'No existe public.piloto_create_reservation_atomic(uuid,date,time,integer,integer,text,text,text); revisar la firma real antes de aplicar esta migración.';
  END IF;
  SELECT p.proargnames INTO v_arg_names FROM pg_proc p WHERE p.oid = v_rpc;
  IF v_arg_names IS DISTINCT FROM ARRAY[
    'p_restaurant_id', 'p_reservation_date', 'p_start_time', 'p_duration_minutes',
    'p_party_size', 'p_customer_name', 'p_customer_phone', 'p_notes'
  ]::text[] THEN
    RAISE EXCEPTION 'La RPC atómica existe, pero sus nombres de parámetros no coinciden con los usados por PILOTO.';
  END IF;
END
$rpc_signature$;

-- Keep the legacy atomic RPC server-side only; the Telegram wrapper calls it
-- as its owner and the n8n HTTP node uses the existing service_role credential.
REVOKE ALL ON FUNCTION public.piloto_create_reservation_atomic(
  uuid, date, time without time zone, integer, integer, text, text, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.piloto_create_reservation_atomic(
  uuid, date, time without time zone, integer, integer, text, text, text
) TO service_role;
DO $rpc_owner_grant$
BEGIN
  EXECUTE format(
    'GRANT EXECUTE ON FUNCTION public.piloto_create_reservation_atomic(uuid, date, time without time zone, integer, integer, text, text, text) TO %I',
    current_user
  );
END
$rpc_owner_grant$;

-- Creation wrapper: requires a verified Telegram link, checks restaurant hours,
-- then delegates mesa assignment and the insert to the existing atomic RPC.
CREATE OR REPLACE FUNCTION public.piloto_create_telegram_reservation_atomic(
  p_restaurant_id uuid,
  p_telegram_user_id bigint,
  p_reservation_date date,
  p_start_time time without time zone,
  p_duration_minutes integer,
  p_party_size integer,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_customer public.customers%ROWTYPE;
  v_end timestamp without time zone;
BEGIN
  SELECT c.* INTO v_customer
  FROM public.restaurant_customer_telegram_links l
  JOIN public.customers c ON c.id = l.customer_id AND c.restaurant_id = l.restaurant_id
  WHERE l.restaurant_id = p_restaurant_id AND l.telegram_user_id = p_telegram_user_id;

  IF v_customer.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'action', 'create_reservation',
      'available', null, 'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'Comparte tu contacto de Telegram antes de reservar.');
  END IF;
  IF p_reservation_date IS NULL OR p_start_time IS NULL OR p_duration_minutes IS NULL
     OR p_duration_minutes NOT BETWEEN 1 AND 1440
     OR p_party_size IS NULL OR p_party_size < 1 THEN
    RETURN jsonb_build_object('success', false, 'action', 'create_reservation',
      'available', null, 'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'Fecha, hora, duración o número de comensales no válidos.');
  END IF;

  v_end := (p_reservation_date + p_start_time) + make_interval(mins => p_duration_minutes);
  IF (p_reservation_date + p_start_time) <= (now() AT TIME ZONE 'Europe/Madrid') THEN
    RETURN jsonb_build_object('success', false, 'action', 'create_reservation',
      'available', false, 'availability_checked', true, 'availability_guaranteed', false,
      'reason', 'La reserva debe ser futura.');
  END IF;
  IF v_end::date <> p_reservation_date THEN
    RETURN jsonb_build_object('success', false, 'action', 'create_reservation',
      'available', false, 'availability_checked', true, 'availability_guaranteed', false,
      'reason', 'La reserva no puede terminar al día siguiente.');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.opening_hours h
    WHERE h.restaurant_id = p_restaurant_id
      AND h.weekday = extract(isodow FROM p_reservation_date)::integer - 1
      AND h.closed IS FALSE
      AND p_start_time >= h.opens_at
      AND v_end::time <= h.closes_at
  ) THEN
    RETURN jsonb_build_object('success', false, 'action', 'create_reservation',
      'available', false, 'availability_checked', true, 'availability_guaranteed', false,
      'reason', 'El restaurante está cerrado o el horario queda fuera de sus turnos.');
  END IF;

  RETURN public.piloto_create_reservation_atomic(
    p_restaurant_id => p_restaurant_id,
    p_reservation_date => p_reservation_date,
    p_start_time => p_start_time,
    p_duration_minutes => p_duration_minutes,
    p_party_size => p_party_size,
    p_customer_name => v_customer.name,
    p_customer_phone => v_customer.phone,
    p_notes => p_notes);
END;
$function$;

-- Listing, modification and cancellation. Identity is resolved only from the
-- Telegram association; p_data never accepts a phone as proof of ownership.
CREATE OR REPLACE FUNCTION public.piloto_manage_telegram_reservation_atomic(
  p_action text,
  p_restaurant_id uuid,
  p_telegram_user_id bigint,
  p_data jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE
  v_customer_id uuid;
  v_id uuid;
  v_res public.reservations%ROWTYPE;
  v_table_id uuid;
  v_new_date date;
  v_new_start time without time zone;
  v_new_end time without time zone;
  v_duration integer;
  v_party integer;
  v_end_ts timestamp without time zone;
  v_now timestamp without time zone := now() AT TIME ZONE 'Europe/Madrid';
  v_items jsonb;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('link_telegram_contact', 'list_my_reservations', 'modify_reservation', 'cancel_reservation') THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'reason', 'Acción no válida.');
  END IF;
  IF p_restaurant_id IS NULL OR p_telegram_user_id IS NULL OR p_telegram_user_id <= 0 THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'verified', false,
      'reason', 'Comparte tu contacto de Telegram desde una conversación privada.');
  END IF;

  IF p_action = 'link_telegram_contact' THEN
    IF coalesce((p_data->>'private_chat')::boolean, false) IS NOT TRUE THEN
      RETURN jsonb_build_object('success', false, 'action', p_action, 'verified', false,
        'reason', 'Comparte tu contacto desde una conversación privada.');
    END IF;
    RETURN public.piloto_link_telegram_contact(
      p_restaurant_id, p_telegram_user_id,
      nullif(p_data->>'contact_user_id', '')::bigint,
      p_data->>'phone', p_data->>'name');
  END IF;

  SELECT customer_id INTO v_customer_id
  FROM public.restaurant_customer_telegram_links
  WHERE restaurant_id = p_restaurant_id AND telegram_user_id = p_telegram_user_id;
  IF v_customer_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'verified', false,
      'reason', 'Comparte tu contacto de Telegram antes de consultar tus reservas.');
  END IF;

  IF p_action = 'list_my_reservations' THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'reservation_date', r.reservation_date,
      'start_time', r.start_time, 'end_time', r.end_time,
      'duration_minutes', extract(epoch FROM (r.end_time - r.start_time))::integer / 60,
      'party_size', r.party_size, 'status', r.status,
      'table_id', r.table_id, 'table_name', t.name
    ) ORDER BY r.reservation_date, r.start_time), '[]'::jsonb)
    INTO v_items
    FROM public.reservations r
    LEFT JOIN public.tables t ON t.id = r.table_id AND t.restaurant_id = r.restaurant_id
    WHERE r.restaurant_id = p_restaurant_id AND r.customer_id = v_customer_id
      AND r.status IN ('pending', 'confirmed', 'seated')
      AND (r.reservation_date + r.start_time) > v_now;
    RETURN jsonb_build_object('success', true, 'action', p_action, 'verified', true,
      'reservations', v_items);
  END IF;

  BEGIN
    v_id := nullif(p_data->>'reservation_id', '')::uuid;
  EXCEPTION WHEN OTHERS THEN
    v_id := NULL;
  END;
  IF v_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'action', p_action,
      'reason', 'Indica cuál de tus reservas quieres gestionar.');
  END IF;

  SELECT r.* INTO v_res
  FROM public.reservations r
  WHERE r.id = v_id AND r.restaurant_id = p_restaurant_id AND r.customer_id = v_customer_id
  FOR UPDATE;
  IF v_res.id IS NULL OR v_res.status IS NULL
     OR v_res.status NOT IN ('pending', 'confirmed', 'seated')
     OR (v_res.reservation_date + v_res.start_time) <= v_now THEN
    RETURN jsonb_build_object('success', false, 'action', p_action,
      'reason', 'No se encontró una reserva futura disponible para esa solicitud.');
  END IF;

  IF p_action = 'cancel_reservation' THEN
    IF coalesce((p_data->>'confirmed')::boolean, false) IS NOT TRUE THEN
      RETURN jsonb_build_object('success', false, 'action', p_action,
        'reason', 'Necesito tu confirmación explícita antes de cancelar.');
    END IF;
    UPDATE public.reservations SET status = 'cancelled'
    WHERE id = v_res.id AND restaurant_id = p_restaurant_id AND customer_id = v_customer_id
    RETURNING * INTO v_res;
    RETURN jsonb_build_object('success', true, 'action', p_action,
      'reservation', jsonb_build_object('id', v_res.id, 'status', v_res.status,
        'reservation_date', v_res.reservation_date, 'start_time', v_res.start_time,
        'end_time', v_res.end_time, 'party_size', v_res.party_size, 'table_id', v_res.table_id));
  END IF;

  v_new_date := coalesce(nullif(p_data->>'reservation_date', '')::date, v_res.reservation_date);
  v_new_start := coalesce(nullif(p_data->>'start_time', '')::time, v_res.start_time);
  v_duration := coalesce(nullif(p_data->>'duration_minutes', '')::integer,
    extract(epoch FROM (v_res.end_time - v_res.start_time))::integer / 60);
  v_party := coalesce(nullif(p_data->>'party_size', '')::integer, v_res.party_size);
  IF v_duration IS NULL OR v_duration NOT BETWEEN 1 AND 1440
     OR v_party IS NULL OR v_party < 1 OR v_new_date IS NULL OR v_new_start IS NULL THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'reason', 'Fecha, hora, duración o comensales no válidos.');
  END IF;
  v_end_ts := (v_new_date + v_new_start) + make_interval(mins => v_duration);
  IF v_end_ts::date <> v_new_date OR (v_new_date + v_new_start) <= v_now THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'reason', 'La nueva reserva debe ser futura y terminar el mismo día.');
  END IF;
  v_new_end := v_end_ts::time;

  IF NOT EXISTS (
    SELECT 1 FROM public.opening_hours h
    WHERE h.restaurant_id = p_restaurant_id
      AND h.weekday = extract(isodow FROM v_new_date)::integer - 1
      AND h.closed IS FALSE AND v_new_start >= h.opens_at AND v_new_end <= h.closes_at
  ) THEN
    RETURN jsonb_build_object('success', false, 'action', p_action,
      'available', false, 'reason', 'El restaurante está cerrado o el horario queda fuera de sus turnos.');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.reservations r
    WHERE r.restaurant_id = p_restaurant_id AND r.id <> v_res.id
      AND r.reservation_date = v_new_date AND r.table_id IS NULL
      AND r.status IN ('pending', 'confirmed', 'seated')
      AND r.start_time < v_new_end AND r.end_time > v_new_start
  ) THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'available', null,
      'reason', 'Hay otra reserva activa sin mesa asignada en ese intervalo; no se puede comprobar la disponibilidad con seguridad.');
  END IF;

  SELECT t.id INTO v_table_id
  FROM public.tables t
  WHERE t.restaurant_id = p_restaurant_id AND t.active IS TRUE AND t.capacity >= v_party
    AND NOT EXISTS (
      SELECT 1 FROM public.reservations r
      WHERE r.table_id = t.id AND r.restaurant_id = p_restaurant_id
        AND r.id <> v_res.id AND r.reservation_date = v_new_date
        AND r.status IN ('pending', 'confirmed', 'seated')
        AND r.start_time < v_new_end AND r.end_time > v_new_start
    )
  ORDER BY t.capacity, t.name, t.id
  LIMIT 1
  FOR UPDATE OF t SKIP LOCKED;

  IF v_table_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'available', false,
      'reason', 'No hay una mesa activa libre con capacidad suficiente para el nuevo horario.');
  END IF;

  UPDATE public.reservations
  SET reservation_date = v_new_date, start_time = v_new_start, end_time = v_new_end,
      party_size = v_party, table_id = v_table_id
  WHERE id = v_res.id AND restaurant_id = p_restaurant_id AND customer_id = v_customer_id
  RETURNING * INTO v_res;

  RETURN jsonb_build_object('success', true, 'action', p_action, 'available', true,
    'availability_checked', true, 'availability_guaranteed', true,
    'reservation', jsonb_build_object('id', v_res.id, 'customer_id', v_res.customer_id,
      'restaurant_id', v_res.restaurant_id, 'reservation_date', v_res.reservation_date,
      'start_time', v_res.start_time, 'end_time', v_res.end_time,
      'duration_minutes', v_duration, 'party_size', v_res.party_size,
      'status', v_res.status, 'source', v_res.source, 'notes', v_res.notes,
      'table_id', v_res.table_id));
EXCEPTION
  WHEN exclusion_violation THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'available', false,
      'availability_checked', true, 'availability_guaranteed', false,
      'reason', 'La mesa se ocupó en paralelo; no se modificó la reserva. Vuelve a consultar disponibilidad.');
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'action', p_action,
      'reason', 'No se pudo completar la operación; no se confirmó ningún cambio.');
END;
$function$;

REVOKE ALL ON FUNCTION public.piloto_normalize_phone(text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.piloto_link_telegram_contact(uuid, bigint, bigint, text, text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.piloto_create_telegram_reservation_atomic(uuid, bigint, date, time without time zone, integer, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.piloto_manage_telegram_reservation_atomic(text, uuid, bigint, jsonb) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.piloto_create_telegram_reservation_atomic(uuid, bigint, date, time without time zone, integer, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.piloto_manage_telegram_reservation_atomic(text, uuid, bigint, jsonb) TO service_role;

-- Keep the web panel in sync with Telegram mutations. Apply only when the
-- standard Supabase publication exists, and avoid adding a table twice.
DO $realtime$
DECLARE
  v_table text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE EXCEPTION 'La publicación supabase_realtime no existe; habilita Realtime antes de aplicar esta migración.';
  END IF;
  FOREACH v_table IN ARRAY ARRAY['reservations', 'customers'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END;
$realtime$;

COMMIT;
