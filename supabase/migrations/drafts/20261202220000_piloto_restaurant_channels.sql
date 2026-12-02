-- PILOTO: canales de mensajería por restaurante (multirestaurante para n8n).
-- BORRADOR: NO aplicado en producción. Revisar contra el esquema real antes de ejecutarlo.
-- No contiene secretos: solo identificadores públicos de canal (phone_number_id de
-- WhatsApp Cloud API, id numérico o @usuario del bot de Telegram). Los tokens de los
-- bots/apps siguen guardados como credenciales de n8n, nunca en esta tabla.
--
-- Qué resuelve: hoy n8n trabaja con un restaurant_id fijo. Con varios restaurantes, cada
-- mensaje entrante debe resolverse a su restaurante a partir del canal por el que llegó:
--   * WhatsApp: metadata.phone_number_id del webhook de Meta.
--   * Telegram: id del bot (el prefijo numérico del token, o getMe.id) o su @usuario.
-- Cada identificador de canal pertenece a un único restaurante (UNIQUE (channel,
-- channel_identifier)); un restaurante puede tener varios canales.
--
-- Seguridad:
--   * RLS activada. Sin políticas de escritura para anon/authenticated: solo service_role
--     (n8n en servidor, que omite la RLS) da de alta, cambia o borra canales.
--   * Propietarios y administradores del restaurante (is_restaurant_admin) pueden LEER los
--     canales de su restaurante, para mostrarlos en Configuración en el futuro.
--   * piloto_resolve_restaurant_channel es SECURITY DEFINER y solo ejecutable por
--     service_role: no expone el mapa canal→restaurante a usuarios del navegador.

BEGIN;

CREATE TABLE IF NOT EXISTS public.restaurant_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('telegram', 'whatsapp')),
  -- WhatsApp: phone_number_id (solo dígitos). Telegram: id numérico del bot o @usuario.
  channel_identifier text NOT NULL CHECK (
    btrim(channel_identifier) <> ''
    AND length(channel_identifier) <= 120
    AND (channel <> 'whatsapp' OR channel_identifier ~ '^[0-9]{5,30}$')
  ),
  display_name text CHECK (display_name IS NULL OR length(display_name) <= 120),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restaurant_channels_channel_identifier_key UNIQUE (channel, channel_identifier)
);

CREATE INDEX IF NOT EXISTS restaurant_channels_restaurant_id_idx
  ON public.restaurant_channels (restaurant_id);

CREATE OR REPLACE FUNCTION public.piloto_touch_restaurant_channels()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.piloto_touch_restaurant_channels() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_restaurant_channels_touch ON public.restaurant_channels;
CREATE TRIGGER trg_restaurant_channels_touch
  BEFORE UPDATE ON public.restaurant_channels
  FOR EACH ROW EXECUTE FUNCTION public.piloto_touch_restaurant_channels();

ALTER TABLE public.restaurant_channels ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.restaurant_channels FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.restaurant_channels TO authenticated;
GRANT ALL ON public.restaurant_channels TO service_role;

DROP POLICY IF EXISTS restaurant_channels_admin_read ON public.restaurant_channels;
CREATE POLICY restaurant_channels_admin_read ON public.restaurant_channels
  FOR SELECT TO authenticated
  USING (public.is_restaurant_admin(restaurant_id));

-- Resolución canal → restaurante para n8n. Devuelve 0 filas si el canal no existe o
-- está desactivado (n8n debe entonces ignorar el mensaje y no responder con datos).
CREATE OR REPLACE FUNCTION public.piloto_resolve_restaurant_channel(
  p_channel text,
  p_channel_identifier text
)
RETURNS TABLE (restaurant_id uuid, restaurant_name text, timezone text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT r.id, r.name, r.timezone
  FROM public.restaurant_channels c
  JOIN public.restaurants r ON r.id = c.restaurant_id
  WHERE c.channel = p_channel
    AND c.channel_identifier = btrim(p_channel_identifier)
    AND c.active IS TRUE
  LIMIT 1;
$function$;
REVOKE ALL ON FUNCTION public.piloto_resolve_restaurant_channel(text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.piloto_resolve_restaurant_channel(text, text) TO service_role;

-- Hora local del restaurante (timestamp sin zona) según restaurants.timezone.
-- Sustituye a `now() AT TIME ZONE 'Europe/Madrid'` en las RPC del bot.
CREATE OR REPLACE FUNCTION public.piloto_restaurant_now(p_restaurant_id uuid)
RETURNS timestamp without time zone
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT now() AT TIME ZONE coalesce(
    (SELECT r.timezone FROM public.restaurants r WHERE r.id = p_restaurant_id),
    'Europe/Madrid'
  );
$function$;
REVOKE ALL ON FUNCTION public.piloto_restaurant_now(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.piloto_restaurant_now(uuid) TO service_role;

COMMIT;

-- ---------------------------------------------------------------------------
-- NOTAS: usar restaurants.timezone en lugar de 'Europe/Madrid' fijo
-- ---------------------------------------------------------------------------
-- Este borrador NO modifica las RPC existentes. Cuando se revisen los borradores del bot,
-- aplicar estos cambios (en una migración aparte, append-only):
--
-- 1) 20261126190000_piloto_telegram_reservations.sql y
--    20261127120000_piloto_whatsapp_identity.sql:
--      IF (p_reservation_date + p_start_time) <= (now() AT TIME ZONE 'Europe/Madrid') THEN
--    →  IF (p_reservation_date + p_start_time) <= public.piloto_restaurant_now(p_restaurant_id) THEN
--
--      v_now timestamp without time zone := now() AT TIME ZONE 'Europe/Madrid';
--    →  v_now timestamp without time zone;            -- y, tras validar p_restaurant_id:
--       v_now := public.piloto_restaurant_now(p_restaurant_id);
--    (en DECLARE p_restaurant_id ya está disponible, pero conviene asignarlo después de
--     comprobar que no es NULL.)
--
-- 2) create_restaurant mantiene 'Europe/Madrid' solo como valor por defecto del parámetro;
--    la web ya envía la zona del navegador (create-restaurant-form.tsx) y la valida contra
--    pg_timezone_names. No hace falta cambiarlo.
--
-- 3) n8n: el prompt del agente usa $now.setZone("Europe/Madrid"). Debe usar la timezone
--    devuelta por piloto_resolve_restaurant_channel (ver docs/n8n/multirestaurante.md).
--
-- Alta de canales (ejemplo, ejecutar como service_role tras revisar; valores ficticios):
--   INSERT INTO public.restaurant_channels (restaurant_id, channel, channel_identifier, display_name)
--   VALUES ('<uuid-restaurante>', 'whatsapp', '<phone_number_id>', 'WhatsApp principal'),
--          ('<uuid-restaurante>', 'telegram', '<id_numerico_bot>', '@MiRestauranteBot');
