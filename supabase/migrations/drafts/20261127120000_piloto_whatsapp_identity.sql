-- PILOTO: identidad WhatsApp Cloud API para Demo 1.
-- BORRADOR: no ejecutar antes de revisar el esquema remoto y las RPC de reservas.
-- Compatible con restaurant_customer_telegram_links; no altera datos ni asociaciones Telegram.

BEGIN;

CREATE TABLE IF NOT EXISTS public.restaurant_customer_whatsapp_links (
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^[0-9]{8,15}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (restaurant_id, phone_e164),
  UNIQUE (restaurant_id, customer_id)
);
ALTER TABLE public.restaurant_customer_whatsapp_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.restaurant_customer_whatsapp_links FROM PUBLIC, anon, authenticated;

-- Exige que la ampliación Telegram usada en producción ya esté instalada.
DO $preflight$
DECLARE v_source_check text;
BEGIN
  IF to_regclass('public.restaurant_customer_telegram_links') IS NULL
     OR to_regprocedure('public.piloto_normalize_phone(text)') IS NULL
     OR to_regprocedure('public.piloto_create_reservation_atomic(uuid,date,time without time zone,integer,integer,text,text,text)') IS NULL THEN
    RAISE EXCEPTION 'Falta el esquema/RPC base de PILOTO Telegram; revisar y aplicar primero la migración Telegram aprobada.';
  END IF;
  SELECT pg_get_constraintdef(c.oid) INTO v_source_check
  FROM pg_constraint c
  WHERE c.conrelid='public.reservations'::regclass
    AND c.conname='reservations_source_check';
  IF v_source_check IS NULL
     OR position('whatsapp' IN lower(v_source_check))=0
     OR position('telegram' IN lower(v_source_check))=0 THEN
    RAISE EXCEPTION 'reservations_source_check debe conservar telegram y admitir whatsapp antes de instalar PILOTO multicanal.';
  END IF;
END
$preflight$;

-- Shared channel identity and reservation RPCs. Legacy Telegram RPCs remain available.

-- Telegram IDs resolve only through the existing verified link. WhatsApp IDs resolve
-- only through Meta's signed sender number and a restaurant-scoped phone mapping.

-- Keep the original reservation engine as the single source of table assignment,
-- overlap protection, inserts and atomic conflict handling; add only a source arg.
CREATE OR REPLACE FUNCTION public.piloto_create_reservation_by_channel_atomic(
  p_restaurant_id uuid,
  p_source text,
  p_reservation_date date,
  p_start_time time without time zone,
  p_duration_minutes integer,
  p_party_size integer,
  p_customer_name text,
  p_customer_phone text,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_end_timestamp timestamp without time zone;
  v_end_time time without time zone;
  v_customer_name text := nullif(btrim(p_customer_name), '');
  v_customer_phone text := nullif(btrim(p_customer_phone), '');
  v_customer_id uuid;
  v_table_id uuid;
  v_reservation public.reservations%ROWTYPE;
BEGIN
  IF p_source IS NULL OR p_source NOT IN ('telegram', 'whatsapp') THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', null,
      'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'Canal de reserva no válido'
    );
  END IF;

  IF p_restaurant_id IS NULL OR p_reservation_date IS NULL OR p_start_time IS NULL THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', null,
      'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'Faltan restaurante, fecha u hora de inicio'
    );
  END IF;

  IF p_duration_minutes IS NULL OR p_duration_minutes < 1 OR p_duration_minutes > 1440 THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', null,
      'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'duration_minutes debe ser un entero entre 1 y 1440'
    );
  END IF;

  IF p_party_size IS NULL OR p_party_size < 1 THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', null,
      'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'party_size debe ser un entero positivo'
    );
  END IF;

  IF v_customer_name IS NULL OR v_customer_phone IS NULL THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', null,
      'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'Se necesitan nombre y teléfono para localizar o crear al cliente'
    );
  END IF;

  v_end_timestamp := (p_reservation_date + p_start_time)
                     + make_interval(mins => p_duration_minutes);

  IF v_end_timestamp::date <> p_reservation_date THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', null,
      'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'La reserva no puede terminar al día siguiente'
    );
  END IF;

  v_end_time := v_end_timestamp::time;

  -- Existing active reservations without a table cannot be safely assigned around.
  IF EXISTS (
    SELECT 1
    FROM public.reservations r
    WHERE r.restaurant_id = p_restaurant_id
      AND r.reservation_date = p_reservation_date
      AND r.table_id IS NULL
      AND (r.status IS NULL OR lower(btrim(r.status)) NOT IN ('cancelled', 'canceled'))
      AND r.start_time < v_end_time
      AND r.end_time > p_start_time
  ) THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', null,
      'availability_checked', true, 'availability_guaranteed', false,
      'reason', 'Hay una reserva activa sin mesa asignada en ese intervalo; no se puede verificar capacidad con seguridad'
    );
  END IF;

  -- Lock one suitable table row. Concurrent RPC calls skip locked tables and
  -- can select another suitable table instead of assigning the same table.
  SELECT t.id
    INTO v_table_id
  FROM public.tables t
  WHERE t.restaurant_id = p_restaurant_id
    AND t.active IS TRUE
    AND t.capacity >= p_party_size
    AND NOT EXISTS (
      SELECT 1
      FROM public.reservations r
      WHERE r.table_id = t.id
        AND r.reservation_date = p_reservation_date
        AND (r.status IS NULL OR lower(btrim(r.status)) NOT IN ('cancelled', 'canceled'))
        AND r.start_time < v_end_time
        AND r.end_time > p_start_time
    )
  ORDER BY t.capacity ASC, t.name ASC, t.id ASC
  LIMIT 1
  FOR UPDATE OF t SKIP LOCKED;

  IF v_table_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', false,
      'availability_checked', true, 'availability_guaranteed', false,
      'reason', 'No hay una mesa activa, libre y con capacidad suficiente para ese intervalo'
    );
  END IF;

  -- Serialize customer resolution for this restaurant and normalized phone.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(
      'piloto-customer:' || p_restaurant_id::text || ':' || lower(v_customer_phone),
      0
    )
  );

  SELECT c.id
    INTO v_customer_id
  FROM public.customers c
  WHERE c.restaurant_id = p_restaurant_id
    AND lower(btrim(c.phone)) = lower(v_customer_phone)
  ORDER BY c.created_at ASC NULLS LAST, c.id ASC
  LIMIT 1;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (restaurant_id, name, phone)
    VALUES (p_restaurant_id, v_customer_name, v_customer_phone)
    RETURNING id INTO v_customer_id;
  END IF;

  INSERT INTO public.reservations (
    restaurant_id, customer_id, table_id, reservation_date,
    start_time, end_time, party_size, status, source, notes
  )
  VALUES (
    p_restaurant_id, v_customer_id, v_table_id, p_reservation_date,
    p_start_time, v_end_time, p_party_size, 'confirmed', p_source, p_notes
  )
  RETURNING * INTO v_reservation;

  RETURN jsonb_build_object(
    'success', true,
    'action', 'create_reservation',
    'available', true,
    'availability_checked', true,
    'availability_guaranteed', true,
    'reason', 'Mesa asignada y reserva creada',
    'reservation', jsonb_build_object(
      'id', v_reservation.id,
      'restaurant_id', v_reservation.restaurant_id,
      'customer_id', v_reservation.customer_id,
      'table_id', v_reservation.table_id,
      'reservation_date', v_reservation.reservation_date,
      'start_time', v_reservation.start_time,
      'end_time', v_reservation.end_time,
      'duration_minutes', p_duration_minutes,
      'party_size', v_reservation.party_size,
      'status', v_reservation.status,
      'source', v_reservation.source,
      'notes', v_reservation.notes
    )
  );

EXCEPTION
  WHEN exclusion_violation THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', false,
      'availability_checked', true, 'availability_guaranteed', false,
      'reason', 'La mesa se ocupó en paralelo; no se creó la reserva. Vuelve a consultar disponibilidad'
    );
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', null,
      'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'No se pudo resolver el cliente por teléfono debido a un conflicto concurrente; vuelve a intentarlo'
    );
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false, 'action', 'create_reservation', 'available', null,
      'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'Error en la reserva transaccional: ' || SQLERRM
    );
END;
$function$;
CREATE OR REPLACE FUNCTION public.piloto_create_reservation_atomic(
  p_restaurant_id uuid, p_reservation_date date, p_start_time time without time zone,
  p_duration_minutes integer, p_party_size integer, p_customer_name text,
  p_customer_phone text, p_notes text DEFAULT NULL
) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $function$
  SELECT public.piloto_create_reservation_by_channel_atomic(
    p_restaurant_id, 'telegram', p_reservation_date, p_start_time,
    p_duration_minutes, p_party_size, p_customer_name, p_customer_phone, p_notes);
$function$;

CREATE OR REPLACE FUNCTION public.piloto_resolve_channel_customer(
  p_restaurant_id uuid, p_channel text, p_telegram_user_id bigint, p_whatsapp_phone text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $function$
DECLARE v_phone text; v_customer_id uuid; v_count integer;
BEGIN
  IF p_restaurant_id IS NULL THEN RETURN NULL; END IF;
  IF p_channel = 'telegram' THEN
    IF p_telegram_user_id IS NULL OR p_telegram_user_id <= 0 THEN RETURN NULL; END IF;
    SELECT customer_id INTO v_customer_id FROM public.restaurant_customer_telegram_links
    WHERE restaurant_id=p_restaurant_id AND telegram_user_id=p_telegram_user_id;
    RETURN v_customer_id;
  END IF;
  IF p_channel <> 'whatsapp' THEN RETURN NULL; END IF;
  v_phone := public.piloto_normalize_phone(p_whatsapp_phone);
  IF v_phone IS NULL OR length(v_phone) NOT BETWEEN 8 AND 15 THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('piloto-whatsapp:'||p_restaurant_id::text||':'||v_phone,0));
  SELECT customer_id INTO v_customer_id FROM public.restaurant_customer_whatsapp_links
  WHERE restaurant_id=p_restaurant_id AND phone_e164=v_phone FOR UPDATE;
  IF v_customer_id IS NOT NULL THEN RETURN v_customer_id; END IF;
  SELECT count(*), min(c.id::text)::uuid INTO v_count, v_customer_id
  FROM public.customers c WHERE c.restaurant_id=p_restaurant_id
    AND public.piloto_normalize_phone(c.phone)=v_phone;
  IF v_count > 1 THEN RETURN NULL; END IF;
  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers(restaurant_id,name,phone)
    VALUES(p_restaurant_id,'Cliente WhatsApp','+'||v_phone) RETURNING id INTO v_customer_id;
  END IF;
  INSERT INTO public.restaurant_customer_whatsapp_links(restaurant_id,customer_id,phone_e164)
  VALUES(p_restaurant_id,v_customer_id,v_phone);
  RETURN v_customer_id;
EXCEPTION WHEN unique_violation THEN RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.piloto_create_channel_reservation_atomic(
  p_restaurant_id uuid,
  p_channel text,
  p_telegram_user_id bigint,
  p_whatsapp_phone text,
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
  IF p_channel NOT IN ('telegram', 'whatsapp') THEN
    RETURN jsonb_build_object('success', false, 'action', 'create_reservation',
      'available', null, 'availability_checked', false, 'availability_guaranteed', false,
      'reason', 'Canal de identidad no válido.');
  END IF;
  SELECT c.* INTO v_customer
  FROM public.customers c
  WHERE c.id = public.piloto_resolve_channel_customer(
    p_restaurant_id, p_channel, p_telegram_user_id, p_whatsapp_phone)
    AND c.restaurant_id = p_restaurant_id;
  IF v_customer.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'action', 'create_reservation',
      'available', null, 'availability_checked', false, 'availability_guaranteed', false,
      'reason', CASE WHEN p_channel = 'telegram'
        THEN 'Comparte tu contacto de Telegram antes de reservar.'
        ELSE 'No se pudo verificar el número de WhatsApp.' END);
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

  RETURN public.piloto_create_reservation_by_channel_atomic(
    p_restaurant_id => p_restaurant_id,
    p_source => p_channel,
    p_reservation_date => p_reservation_date,
    p_start_time => p_start_time,
    p_duration_minutes => p_duration_minutes,
    p_party_size => p_party_size,
    p_customer_name => v_customer.name,
    p_customer_phone => v_customer.phone,
    p_notes => p_notes);
END;
$function$;

CREATE OR REPLACE FUNCTION public.piloto_manage_channel_reservation_atomic(
  p_action text,
  p_restaurant_id uuid,
  p_channel text,
  p_telegram_user_id bigint,
  p_whatsapp_phone text,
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
  IF p_restaurant_id IS NULL OR p_channel NOT IN ('telegram', 'whatsapp') THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'verified', false,
      'reason', 'Identidad o restaurante no válidos.');
  END IF;
  IF p_action = 'link_telegram_contact' THEN
    IF p_channel <> 'telegram' OR p_telegram_user_id IS NULL OR p_telegram_user_id <= 0
       OR coalesce((p_data->>'private_chat')::boolean, false) IS NOT TRUE THEN
      RETURN jsonb_build_object('success', false, 'action', p_action, 'verified', false,
        'reason', 'Comparte tu propio contacto desde un chat privado de Telegram.');
    END IF;
    RETURN public.piloto_link_telegram_contact(
      p_restaurant_id, p_telegram_user_id,
      nullif(p_data->>'contact_user_id', '')::bigint,
      p_data->>'phone', p_data->>'name');
  END IF;

  v_customer_id := public.piloto_resolve_channel_customer(
    p_restaurant_id, p_channel, p_telegram_user_id, p_whatsapp_phone);
  IF v_customer_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'action', p_action, 'verified', false,
      'reason', CASE WHEN p_channel = 'telegram'
        THEN 'Comparte tu contacto de Telegram antes de consultar tus reservas.'
        ELSE 'No se pudo verificar el número de WhatsApp.' END);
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

-- Preserve the exact legacy Telegram RPC signatures while routing their work through
-- the shared channel-aware implementation above.
CREATE OR REPLACE FUNCTION public.piloto_create_telegram_reservation_atomic(
  p_restaurant_id uuid, p_telegram_user_id bigint, p_reservation_date date,
  p_start_time time without time zone, p_duration_minutes integer,
  p_party_size integer, p_notes text DEFAULT NULL
) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $function$
  SELECT public.piloto_create_channel_reservation_atomic(
    p_restaurant_id, 'telegram', p_telegram_user_id, NULL,
    p_reservation_date, p_start_time, p_duration_minutes, p_party_size, p_notes);
$function$;

CREATE OR REPLACE FUNCTION public.piloto_manage_telegram_reservation_atomic(
  p_action text, p_restaurant_id uuid, p_telegram_user_id bigint,
  p_data jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp
AS $function$
  SELECT public.piloto_manage_channel_reservation_atomic(
    p_action, p_restaurant_id, 'telegram', p_telegram_user_id, NULL, p_data);
$function$;

REVOKE ALL ON FUNCTION public.piloto_create_telegram_reservation_atomic(uuid,bigint,date,time without time zone,integer,integer,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.piloto_manage_telegram_reservation_atomic(text,uuid,bigint,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.piloto_create_telegram_reservation_atomic(uuid,bigint,date,time without time zone,integer,integer,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.piloto_manage_telegram_reservation_atomic(text,uuid,bigint,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.piloto_create_reservation_by_channel_atomic(uuid,text,date,time without time zone,integer,integer,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.piloto_create_reservation_by_channel_atomic(uuid,text,date,time without time zone,integer,integer,text,text,text) TO service_role;
REVOKE ALL ON FUNCTION public.piloto_resolve_channel_customer(uuid,text,bigint,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.piloto_create_channel_reservation_atomic(uuid,text,bigint,text,date,time without time zone,integer,integer,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.piloto_manage_channel_reservation_atomic(text,uuid,text,bigint,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.piloto_resolve_channel_customer(uuid,text,bigint,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.piloto_create_channel_reservation_atomic(uuid,text,bigint,text,date,time without time zone,integer,integer,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.piloto_manage_channel_reservation_atomic(text,uuid,text,bigint,text,jsonb) TO service_role;

COMMIT;
