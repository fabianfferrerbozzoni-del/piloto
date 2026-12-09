export const CONTACT_EMAIL = "atendia.reservas@gmail.com";

/**
 * Número de WhatsApp de Atendia en formato internacional, solo dígitos (p. ej. "34600123456").
 * Mientras esté vacío, el enlace de WhatsApp permanece oculto.
 */
export const CONTACT_WHATSAPP = "34682844748";

const SUBJECT = "Activar el asistente de reservas";

export function contactMailto(restaurantName?: string): string {
  const body = `Hola, acabo de crear mi cuenta en Atendia${
    restaurantName ? ` para ${restaurantName}` : ""
  } y quiero activar el asistente de reservas.`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;
}

export function contactWhatsapp(restaurantName?: string): string | null {
  if (!/^\d{8,15}$/.test(CONTACT_WHATSAPP)) return null;
  const text = `Hola, acabo de crear mi cuenta en Atendia${
    restaurantName ? ` para ${restaurantName}` : ""
  } y quiero activar el asistente de reservas.`;
  return `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
