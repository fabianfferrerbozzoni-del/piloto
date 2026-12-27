// Sectores (nichos) de Atendia. Cada uno tiene su sección web y su demo de voz.
// El `id` es el valor que viaja como `nicho` hasta el webhook de n8n (restaurantes | estetica | otros).

export const NICHO_IDS = ["restaurantes", "estetica", "otros"] as const;
export type NichoId = (typeof NICHO_IDS)[number];

export type NichoIcono = "restaurantes" | "estetica" | "otros";

export interface Nicho {
  id: NichoId;
  /** Ruta pública de la sección. */
  path: "/restaurantes" | "/estetica" | "/otros";
  icono: NichoIcono;
  /** Nombre corto para la tarjeta de la home. */
  nombre: string;
  /** Descripción de una línea en la tarjeta de la home. */
  resumen: string;
  /** Etiqueta del hero de la sección. */
  etiqueta: string;
  titular: string;
  titularEnfasis: string;
  descripcion: string;
  /** Primera frase que dice el asistente en la demo. */
  saludo: string;
  /** Contexto para el asistente (metadata de la llamada). */
  contexto: string;
  /** Pasos orientativos de la demo. */
  pasos: string[];
  ejemplos: string[];
  beneficios: { titulo: string; texto: string }[];
  /** Texto del botón de alta. */
  ctaRegistro: string;
  /** Meta SEO. */
  titulo: string;
  metaDescripcion: string;
}

export const NICHOS: Record<NichoId, Nicho> = {
  restaurantes: {
    id: "restaurantes",
    path: "/restaurantes",
    icono: "restaurantes",
    nombre: "Restaurantes",
    resumen: "Reservas de mesa sin llamadas perdidas.",
    etiqueta: "Para restaurantes",
    titular: "Que ninguna llamada",
    titularEnfasis: "se quede sin mesa.",
    descripcion:
      "Atendia es una recepcionista de IA que atiende a tus clientes, toma las reservas y las organiza en un panel simple de mesas y clientes. Tú te dedicas al servicio.",
    saludo: "Hola, buenas, restaurante Atendia. ¿Quieres reservar una mesa?",
    contexto:
      "Eres la recepcionista de un restaurante. Gestionas reservas de mesa: día, hora, número de comensales y nombre. Puedes cambiar o cancelar reservas. Habla corto y natural, en español de España.",
    pasos: [
      "Pulsa el botón y permite el micrófono.",
      "Di, por ejemplo: «Una mesa para 4 mañana a las 21:00».",
      "También puedes cambiar o cancelar una reserva.",
    ],
    ejemplos: [
      "Una mesa para 4 mañana a las 21:00",
      "¿Tenéis terraza?",
      "Quiero cancelar mi reserva",
    ],
    beneficios: [
      {
        titulo: "Reservas sin llamadas perdidas",
        texto:
          "Cada llamada que no coges es una mesa que se va a otro sitio. Atendia responde siempre.",
      },
      {
        titulo: "Sala y mesas bajo control",
        texto: "Ve qué mesas están libres, reservadas u ocupadas, sin solapamientos.",
      },
      {
        titulo: "Clientes y equipo",
        texto: "Historial de tus clientes y permisos para tu equipo.",
      },
    ],
    ctaRegistro: "Registra tu restaurante",
    titulo: "Atendia para restaurantes — Recepcionista de IA para reservas",
    metaDescripcion:
      "Atendia atiende las llamadas de tu restaurante, toma las reservas por ti y las ordena en un panel sencillo de mesas y clientes.",
  },
  estetica: {
    id: "estetica",
    path: "/estetica",
    icono: "estetica",
    nombre: "Belleza y estética",
    resumen: "Citas para peluquerías, centros de estética y uñas.",
    etiqueta: "Belleza y estética",
    titular: "Tu agenda llena,",
    titularEnfasis: "aunque estés con un cliente.",
    descripcion:
      "Mientras trabajas con las manos ocupadas, Atendia contesta, ofrece hueco para el servicio que pide cada cliente y deja la cita anotada. Sin interrupciones en cabina.",
    saludo: "Hola, buenas, centro de estética Atendia. ¿Quieres pedir cita?",
    contexto:
      "Eres la recepcionista de un centro de belleza y estética (peluquería, uñas, tratamientos). Gestionas citas: servicio, día, hora y nombre. Puedes cambiar o cancelar citas. Habla corto y natural, en español de España.",
    pasos: [
      "Pulsa el botón y permite el micrófono.",
      "Di, por ejemplo: «Quiero cita para corte y color el viernes por la tarde».",
      "También puedes cambiar o cancelar una cita.",
    ],
    ejemplos: [
      "Cita para manicura el jueves a las 17:00",
      "¿Cuánto dura un tratamiento facial?",
      "Necesito cambiar mi cita",
    ],
    beneficios: [
      {
        titulo: "Cero interrupciones en cabina",
        texto: "No sueltes las tijeras para coger el teléfono: Atendia atiende por ti.",
      },
      {
        titulo: "Citas por servicio",
        texto: "Pide el servicio, el día y la hora, y deja la cita anotada sin solapes.",
      },
      {
        titulo: "Menos huecos y plantones",
        texto: "Cambios y cancelaciones a tiempo para volver a llenar la agenda.",
      },
    ],
    ctaRegistro: "Quiero Atendia en mi centro",
    titulo: "Atendia para belleza y estética — Recepcionista de IA para citas",
    metaDescripcion:
      "Atendia atiende las llamadas de tu peluquería o centro de estética y gestiona las citas por ti, aunque estés con un cliente.",
  },
  otros: {
    id: "otros",
    path: "/otros",
    icono: "otros",
    nombre: "Otros negocios",
    resumen: "Veterinarios, fisios, mecánicos y más.",
    etiqueta: "Otros negocios",
    titular: "Atiende cada llamada",
    titularEnfasis: "y no pierdas ni un cliente.",
    descripcion:
      "Veterinarios, fisioterapeutas, mecánicos y cualquier negocio con cita: Atendia coge el teléfono, recoge el motivo de la visita y agenda la cita por ti.",
    saludo: "Hola, buenas, Atendia. ¿En qué te puedo ayudar? ¿Quieres pedir cita?",
    contexto:
      "Eres la recepcionista de un negocio de servicios con cita previa (clínica veterinaria, fisioterapia, taller mecánico). Gestionas citas: motivo de la visita, día, hora y nombre. Puedes cambiar o cancelar citas. Habla corto y natural, en español de España.",
    pasos: [
      "Pulsa el botón y permite el micrófono.",
      "Di, por ejemplo: «Quiero cita para revisar el coche el lunes por la mañana».",
      "También puedes cambiar o cancelar una cita.",
    ],
    ejemplos: [
      "Cita para vacunar a mi perro el martes",
      "Necesito fisio para el hombro esta semana",
      "Quiero pedir cita para la ITV del coche",
    ],
    beneficios: [
      {
        titulo: "Atiende mientras trabajas",
        texto:
          "En quirófano, en camilla o debajo de un coche: el teléfono siempre tiene respuesta.",
      },
      {
        titulo: "Recoge el motivo de la visita",
        texto: "Sabes qué necesita cada cliente antes de que llegue.",
      },
      {
        titulo: "Citas ordenadas",
        texto: "Cada cita queda anotada, con opción de cambiarla o cancelarla.",
      },
    ],
    ctaRegistro: "Quiero Atendia en mi negocio",
    titulo: "Atendia para veterinarios, fisios y mecánicos — Recepcionista de IA",
    metaDescripcion:
      "Atendia atiende las llamadas de tu clínica veterinaria, centro de fisioterapia o taller y gestiona las citas por ti.",
  },
};

export const LISTA_NICHOS: Nicho[] = NICHO_IDS.map((id) => NICHOS[id]);

/** Opciones de llamada que se envían a Vapi: el adaptador reenvía `metadata.nicho` a n8n. */
export function opcionesDeLlamada(nicho: Nicho) {
  return {
    firstMessage: nicho.saludo,
    metadata: { nicho: nicho.id, contexto: nicho.contexto },
    variableValues: { nicho: nicho.id },
  };
}
