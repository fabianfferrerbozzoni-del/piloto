import type { NichoId } from "@/lib/niches";

// Textos de la subhome de cada sector.
export type LandingCopy = {
  etiqueta: string;
  titulo1: string;
  titulo2: string;
  intro: string;
  notaDemo: string;
  chat: [string, string, string];
  anotada: string;
  features: { title: string; text: string }[];
  steps: { n: string; title: string; text: string }[];
  somos: string;
  tecnologiaPara: [string, string];
};

const pasos = (alta: string, anota: string) => [
  { n: "1", title: "Te registras", text: alta },
  {
    n: "2",
    title: "Atendia contesta",
    text: "Tus clientes llaman o escriben y la recepcionista gestiona la cita.",
  },
  { n: "3", title: "Tú lo ves todo", text: anota },
];

export const LANDING: Record<NichoId, LandingCopy> = {
  restaurantes: {
    etiqueta: "Para restaurantes",
    titulo1: "Que ninguna llamada",
    titulo2: "se quede sin mesa.",
    intro:
      "Atendia es una recepcionista de IA que atiende a tus clientes, toma las reservas y las organiza en un panel simple. Tú te dedicas al servicio.",
    notaDemo: "Prueba la demo de voz: es como llamar a un restaurante de verdad.",
    chat: [
      "Hola, ¿para cuántas personas y qué día?",
      "Mesa para 4 el sábado a las 21:00.",
      "Perfecto, te la dejo reservada. ¿A nombre de quién?",
    ],
    anotada: "Reserva anotada en tu panel",
    features: [
      {
        title: "Recepcionista de voz con IA",
        text: "Atiende como una persona: confirma día, hora y comensales, y también cambia o cancela reservas.",
      },
      {
        title: "Reservas sin llamadas perdidas",
        text: "Cada llamada que no puedes coger es una mesa que se va a otro sitio. Atendia responde siempre.",
      },
      {
        title: "Sala y mesas bajo control",
        text: "Ve de un vistazo qué mesas están libres, reservadas u ocupadas, sin solapamientos.",
      },
      {
        title: "Clientes y equipo",
        text: "Guarda el historial de tus clientes y da acceso a tu equipo con los permisos justos.",
      },
    ],
    steps: pasos(
      "Creas tu cuenta y das de alta tu restaurante: horarios, zonas y mesas.",
      "Las reservas aparecen al instante en tu panel, listas para el servicio.",
    ),
    somos:
      "Somos Atendia, un proyecto nacido para ayudar a los restaurantes a no perder reservas por falta de tiempo o de personal.",
    tecnologiaPara: ["Tecnología hecha para", "la hostelería."],
  },
  estetica: {
    etiqueta: "Para belleza y estética",
    titulo1: "Que ninguna llamada",
    titulo2: "se quede sin cita.",
    intro:
      "Atendia es una recepcionista de IA que atiende a tus clientas mientras trabajas, da las citas y las organiza en una agenda simple.",
    notaDemo: "Prueba la demo de voz: es como llamar a tu centro de verdad.",
    chat: [
      "Hola, ¿qué tratamiento quieres y qué día?",
      "Una manicura el jueves por la tarde.",
      "Perfecto, te apunto el jueves. ¿A nombre de quién?",
    ],
    anotada: "Cita anotada en tu agenda",
    features: [
      {
        title: "Recepcionista de voz con IA",
        text: "Contesta mientras tienes las manos ocupadas: pide servicio, día y hora, y también cambia o cancela citas.",
      },
      {
        title: "Citas sin llamadas perdidas",
        text: "Cada llamada sin atender es una clienta que reserva en otro sitio. Atendia responde siempre.",
      },
      {
        title: "Agenda y servicios",
        text: "Define tus servicios y duraciones y ve tu día de un vistazo, sin solapamientos.",
      },
      {
        title: "Clientes y equipo",
        text: "Guarda el historial de tus clientas y da acceso a tu equipo con los permisos justos.",
      },
    ],
    steps: pasos(
      "Creas tu cuenta y das de alta tu centro: horarios y servicios.",
      "Las citas aparecen al instante en tu agenda.",
    ),
    somos:
      "Somos Atendia, un proyecto nacido para ayudar a los centros de belleza a no perder citas por estar trabajando.",
    tecnologiaPara: ["Tecnología hecha para", "tu centro."],
  },
  otros: {
    etiqueta: "Para negocios con cita",
    titulo1: "Que ninguna llamada",
    titulo2: "se quede sin cita.",
    intro:
      "Atendia es una recepcionista de IA para clínicas, talleres, gestorías y cualquier negocio con cita: atiende, da las citas y las organiza en una agenda simple.",
    notaDemo: "Prueba la demo de voz: es como llamar a tu negocio de verdad.",
    chat: [
      "Hola, ¿para qué necesitas la cita y qué día?",
      "Revisar el coche el martes por la mañana.",
      "Perfecto, te lo apunto el martes. ¿A nombre de quién?",
    ],
    anotada: "Cita anotada en tu agenda",
    features: [
      {
        title: "Recepcionista de voz con IA",
        text: "Atiende como una persona: pide motivo, día y hora, y también cambia o cancela citas.",
      },
      {
        title: "Citas sin llamadas perdidas",
        text: "Cada llamada sin atender es un cliente que se va a otro sitio. Atendia responde siempre.",
      },
      {
        title: "Agenda y servicios",
        text: "Define tus servicios y duraciones y ve tu día de un vistazo, sin solapamientos.",
      },
      {
        title: "Clientes y equipo",
        text: "Guarda el historial de tus clientes y da acceso a tu equipo con los permisos justos.",
      },
    ],
    steps: pasos(
      "Creas tu cuenta y das de alta tu negocio: horarios y servicios.",
      "Las citas aparecen al instante en tu agenda.",
    ),
    somos:
      "Somos Atendia, un proyecto nacido para ayudar a los pequeños negocios a no perder citas por falta de tiempo o de personal.",
    tecnologiaPara: ["Tecnología hecha para", "tu negocio."],
  },
};
