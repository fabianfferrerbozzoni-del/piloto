// Detección de navegadores integrados y mensajes claros para fallos de micrófono en la demo.

const INTEGRADOS: RegExp[] = [
  /\bGSA\//, // app de Google (iOS y Android)
  /Instagram/i,
  /FBAN|FBAV|FB_IAB/, // Facebook / Messenger
  /WhatsApp/i,
  /Line\//,
  /Snapchat/i,
  /TikTok|musical_ly|BytedanceWebview/i,
  /LinkedInApp/i,
  /Twitter/i,
  /; wv\)/, // WebView genérico de Android
];

/** true si el user agent parece un navegador integrado en otra app (no fiable al 100 %). */
export function esNavegadorIntegrado(ua: string): boolean {
  if (INTEGRADOS.some((re) => re.test(ua))) return true;
  // WebView de iOS: lleva "Mobile/" pero no el token "Safari/" (Safari y Chrome iOS sí lo llevan).
  return /iPhone|iPad|iPod/.test(ua) && /AppleWebKit/.test(ua) && !/Safari\//.test(ua);
}

export const AVISO_NAVEGADOR_INTEGRADO =
  "Para usar el micrófono, abre esta página en Chrome o Safari. Desde la app de Google (o Instagram, WhatsApp…) no funciona.";

export const MENSAJE_NAVEGADOR_INTEGRADO =
  "No se puede usar el micrófono desde aquí. Abre esta página en Chrome o Safari (puedes copiar el enlace con el botón de abajo) y vuelve a pulsar «Hablar».";

export const MENSAJE_PERMISO_DENEGADO =
  "No tenemos permiso para usar el micrófono. Permítelo en el aviso del navegador o en los ajustes del sitio y vuelve a pulsar «Hablar». Si no te funciona, abre esta página en Chrome o Safari.";

const NOMBRES_PERMISO = ["NotAllowedError", "SecurityError", "PermissionDeniedError"];

/** true si el error parece un rechazo de permiso de micrófono / contexto no permitido. */
export function esErrorDePermiso(e: unknown): boolean {
  const err = e as {
    name?: unknown;
    message?: unknown;
    error?: { message?: unknown; name?: unknown };
  } | null;
  const textos = [e, err?.name, err?.message, err?.error?.name, err?.error?.message].map((v) =>
    typeof v === "string" ? v : "",
  );
  return textos.some(
    (t) =>
      NOMBRES_PERMISO.some((n) => t.includes(n)) ||
      /not allowed by the user agent|permission (denied|dismissed)|denied permission/i.test(t),
  );
}

export function mensajeParaPermiso(ua: string): string {
  return esNavegadorIntegrado(ua) ? MENSAJE_NAVEGADOR_INTEGRADO : MENSAJE_PERMISO_DENEGADO;
}
