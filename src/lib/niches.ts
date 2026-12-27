// Sectores de Atendia. El `id` es el valor `nicho` que el adaptador de Supabase reenvía a n8n.
export type NichoId = "restaurantes" | "estetica" | "otros";

export type Nicho = {
  id: NichoId;
  ruta: "/restaurantes" | "/estetica" | "/otros";
  nombre: string;
  descripcion: string;
  demo: {
    titulo: string;
    intro: string;
    saludo: string;
    pasos: string[];
    preguntaCta: string;
    textoCta: string;
    botonCta: string;
  };
};

export const NICHOS: Record<NichoId, Nicho> = {
  restaurantes: {
    id: "restaurantes",
    ruta: "/restaurantes",
    nombre: "Restaurantes",
    descripcion: "Reservas de mesa por teléfono, sin llamadas perdidas.",
    demo: {
      titulo: "Habla con tu futura",
      intro: "Llama como lo haría un cliente. Es una demostración: las reservas son de prueba.",
      saludo: "Hola buenas, restaurante Atendia, ¿quieres reservar una mesa?",
      pasos: [
        "Pulsa el botón y permite el micrófono.",
        "Di, por ejemplo: «Una mesa para 4 mañana a las 21:00».",
        "También puedes cambiar o cancelar una reserva.",
      ],
      preguntaCta: "¿La quieres en tu restaurante?",
      textoCta: "Crea tu cuenta, da de alta tu restaurante y empieza a gestionar tus reservas.",
      botonCta: "Registra tu restaurante",
    },
  },
  estetica: {
    id: "estetica",
    ruta: "/estetica",
    nombre: "Belleza y estética",
    descripcion: "Citas para peluquería, uñas, facial, depilación y masajes.",
    demo: {
      titulo: "Habla con la futura",
      intro: "Llama como lo haría una clienta. Es una demostración: las citas son de prueba.",
      saludo: "Hola buenas, centro de estética Atendia, ¿quieres pedir cita?",
      pasos: [
        "Pulsa el botón y permite el micrófono.",
        "Di, por ejemplo: «Quiero una manicura el jueves por la tarde».",
        "También puedes cambiar o cancelar una cita.",
      ],
      preguntaCta: "¿La quieres en tu centro?",
      textoCta: "Crea tu cuenta, da de alta tu negocio y empieza a gestionar tus citas.",
      botonCta: "Registra tu negocio",
    },
  },
  otros: {
    id: "otros",
    ruta: "/otros",
    nombre: "Otros negocios",
    descripcion: "Veterinarios, fisios, mecánicos y cualquier negocio con cita.",
    demo: {
      titulo: "Habla con la futura",
      intro: "Llama como lo haría un cliente. Es una demostración: las citas son de prueba.",
      saludo: "Hola buenas, Atendia, ¿en qué te puedo ayudar? ¿Quieres pedir cita?",
      pasos: [
        "Pulsa el botón y permite el micrófono.",
        "Di, por ejemplo: «Necesito cita para revisar el coche el martes».",
        "También puedes cambiar o cancelar una cita.",
      ],
      preguntaCta: "¿La quieres en tu negocio?",
      textoCta: "Crea tu cuenta, da de alta tu negocio y empieza a gestionar tus citas.",
      botonCta: "Registra tu negocio",
    },
  },
};

export const NICHO_LISTA = Object.values(NICHOS);
