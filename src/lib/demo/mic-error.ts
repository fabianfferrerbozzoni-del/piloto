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

export const MENSAJE_NAVEGADOR_INTEGRADO =
  "Este navegador (el de una app como Google, WhatsApp o Instagram) no deja usar el micrófono. Abre el enlace en Safari o Chrome.";

export const MENSAJE_PERMISO_DENEGADO =
  "No tenemos permiso para usar el micrófono. Permítelo en el aviso del navegador o en los ajustes del sitio y vuelve a pulsar «Hablar». Si estás dentro de otra app (Google, WhatsApp, Instagram…), abre el enlace en Safari o Chrome.";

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
