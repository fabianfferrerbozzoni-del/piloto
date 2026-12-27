import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  LayoutGrid,
  Mic,
  PhoneCall,
  Users,
  ArrowRight,
  Clock,
  PawPrint,
  Scissors,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";

import { LogoMark, Wordmark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { LISTA_NICHOS, type NichoIcono } from "@/lib/niches/niches";

const ICONOS_NICHO: Record<NichoIcono, typeof UtensilsCrossed> = {
  restaurantes: UtensilsCrossed,
  estetica: Scissors,
  otros: PawPrint,
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Atendia — Recepcionista de IA para tu negocio" },
      {
        name: "description",
        content:
          "Atendia atiende las llamadas de tu restaurante, centro de estética, clínica o taller y gestiona las reservas y citas por ti.",
      },
      { property: "og:title", content: "Atendia — Recepcionista de IA para tu negocio" },
      {
        property: "og:description",
        content: "Una recepcionista de IA que nunca deja una llamada sin contestar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const features = [
  {
    icon: Mic,
    title: "Recepcionista de voz con IA",
    text: "Atiende como una persona: confirma día, hora y comensales, y también cambia o cancela reservas.",
  },
  {
    icon: CalendarCheck,
    title: "Reservas sin llamadas perdidas",
    text: "Cada llamada que no puedes coger es una mesa que se va a otro sitio. Atendia responde siempre.",
  },
  {
    icon: LayoutGrid,
    title: "Sala y mesas bajo control",
    text: "Ve de un vistazo qué mesas están libres, reservadas u ocupadas, sin solapamientos.",
  },
  {
    icon: Users,
    title: "Clientes y equipo",
    text: "Guarda el historial de tus clientes y da acceso a tu equipo con los permisos justos.",
  },
];

const steps = [
  {
    n: "1",
    title: "Te registras",
    text: "Creas tu cuenta y das de alta tu restaurante: horarios, zonas y mesas.",
  },
  {
    n: "2",
    title: "Atendia contesta",
    text: "Tus clientes llaman o escriben y la recepcionista gestiona la reserva.",
  },
  {
    n: "3",
    title: "Tú lo ves todo",
    text: "Las reservas aparecen al instante en tu panel, listas para el servicio.",
  },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <LogoMark className="size-8" />
            <Wordmark />
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#sectores" className="hover:text-foreground">
              Sectores
            </a>
            <a href="#servicio" className="hover:text-foreground">
              Servicio
            </a>
            <a href="#como-funciona" className="hover:text-foreground">
              Cómo funciona
            </a>
            <a href="#quienes-somos" className="hover:text-foreground">
              Quiénes somos
            </a>
            <a href="#contacto" className="hover:text-foreground">
              Contacto
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/auth">Iniciar sesión</Link>
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <Link to="/auth" search={{ modo: "registro" }}>
                Registrarme
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-40 -top-40 size-[34rem] rounded-full bg-primary-soft blur-3xl"
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:py-28 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                <Sparkles className="size-3.5 text-primary" /> Para negocios con reservas y citas
              </span>
              <h1 className="mt-6 font-display text-5xl leading-[1.03] sm:text-6xl lg:text-7xl">
                Que ninguna llamada
                <br />
                <em className="text-primary">se quede sin mesa.</em>
              </h1>
              <p className="mt-6 max-w-xl text-lg text-muted-foreground">
                Atendia es una recepcionista de IA que atiende a tus clientes, toma las reservas y
                citas y las organiza en un panel simple. Tú te dedicas a tu negocio.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="h-12 px-7 text-base">
                  <a href="#sectores">
                    <PhoneCall /> Probar la demo de voz
                  </a>
                </Button>
                <Button asChild variant="outline" size="lg" className="h-12 px-7 text-base">
                  <Link to="/auth" search={{ modo: "registro" }}>
                    Crear mi cuenta <ArrowRight />
                  </Link>
                </Button>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Elige tu sector y habla con el asistente: es como llamar a tu negocio de verdad.
              </p>
            </div>

            {/* Tarjeta ilustrativa de conversación */}
            <div className="relative">
              <div className="rounded-3xl border border-border bg-card p-6 shadow-float">
                <div className="flex items-center gap-3 border-b border-border pb-4">
                  <LogoMark className="size-9" />
                  <div>
                    <p className="text-sm font-medium">Recepcionista Atendia</p>
                    <p className="flex items-center gap-1.5 text-xs text-free">
                      <span className="size-1.5 rounded-full bg-free" /> Disponible 24/7
                    </p>
                  </div>
                </div>
                <div className="mt-5 space-y-3 text-sm">
                  <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-secondary px-4 py-2.5">
                    Hola, ¿para cuántas personas y qué día?
                  </p>
                  <p className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-primary-foreground">
                    Mesa para 4 el sábado a las 21:00.
                  </p>
                  <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-secondary px-4 py-2.5">
                    Perfecto, te la dejo reservada. ¿A nombre de quién?
                  </p>
                </div>
                <div className="mt-5 flex items-center gap-2 rounded-xl bg-reserved-soft px-4 py-3 text-sm text-reserved">
                  <Clock className="size-4" /> Reserva anotada en tu panel
                </div>
              </div>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Ejemplo ilustrativo de una conversación
              </p>
            </div>
          </div>
        </section>

        {/* Sectores */}
        <section id="sectores" className="scroll-mt-20 border-t border-border">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <p className="text-sm font-medium text-primary">Elige tu sector</p>
            <h2 className="mt-2 max-w-2xl font-display text-4xl sm:text-5xl">
              ¿Qué tipo de negocio tienes?
            </h2>
            <p className="mt-4 max-w-xl text-muted-foreground">
              Cada sector tiene su asistente y su demo de voz. Entra y habla con él.
            </p>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {LISTA_NICHOS.map((n) => {
                const Icon = ICONOS_NICHO[n.icono];
                return (
                  <Link
                    key={n.id}
                    to={n.path}
                    className="group flex aspect-square flex-col justify-between rounded-3xl border border-border bg-card p-7 shadow-sm transition hover:-translate-y-1 hover:border-primary hover:shadow-float focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                      <Icon className="size-7" />
                    </span>
                    <div>
                      <h3 className="font-display text-3xl">{n.nombre}</h3>
                      <p className="mt-2 text-sm text-muted-foreground">{n.resumen}</p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                        Probar la demo{" "}
                        <ArrowRight className="size-4 transition group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Servicio */}
        <section id="servicio" className="scroll-mt-20 border-t border-border bg-card">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <p className="text-sm font-medium text-primary">Qué proponemos</p>
            <h2 className="mt-2 max-w-2xl font-display text-4xl sm:text-5xl">
              Menos teléfono, más tiempo para tus clientes.
            </h2>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-2xl border border-border bg-background p-6">
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-5 font-medium">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Cómo funciona */}
        <section id="como-funciona" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <p className="text-sm font-medium text-primary">Cómo funciona</p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl">Tres pasos y listo.</h2>
            <ol className="mt-12 grid gap-8 md:grid-cols-3">
              {steps.map((s) => (
                <li key={s.n} className="relative">
                  <span className="font-display text-6xl text-primary/25">{s.n}</span>
                  <h3 className="mt-1 text-lg font-medium">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Quiénes somos */}
        <section id="quienes-somos" className="scroll-mt-20 bg-sidebar text-sidebar-foreground">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-2">
            <h2 className="font-display text-4xl text-sidebar-accent-foreground sm:text-5xl">
              Tecnología hecha para <em className="text-sidebar-primary">la hostelería.</em>
            </h2>
            <div className="space-y-4 text-sidebar-muted">
              <p>
                Somos Atendia, un proyecto nacido para ayudar a los restaurantes a no perder
                reservas por falta de tiempo o de personal.
              </p>
              <p>
                Creemos que la tecnología tiene que ser simple: una recepcionista que contesta por
                ti y un panel claro donde ver tu sala, tus reservas y tus clientes, sin cursos ni
                manuales.
              </p>
            </div>
          </div>
        </section>

        {/* Contacto / CTA */}
        <section id="contacto" className="scroll-mt-20">
          <div className="mx-auto max-w-3xl px-5 py-24 text-center">
            <h2 className="font-display text-4xl sm:text-5xl">
              ¿Hablamos? <em className="text-primary">Empieza por probarla.</em>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-muted-foreground">
              Habla con el bot ahora mismo o crea tu cuenta y da de alta tu restaurante en unos
              minutos.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="h-12 px-7 text-base">
                <a href="#sectores">
                  <PhoneCall /> Hablar con el bot
                </a>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-12 px-7 text-base">
                <Link to="/auth" search={{ modo: "registro" }}>
                  Registrarme
                </Link>
              </Button>
            </div>
            <p className="mt-8 text-sm text-muted-foreground">
              ¿Prefieres escribirnos?{" "}
              <a
                href="mailto:atendia.reservas@gmail.com"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                atendia.reservas@gmail.com
              </a>
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2">
            <LogoMark className="size-6" />
            <span>Atendia · Recepcionista de IA para tu negocio</span>
          </div>
          <Link to="/auth" className="hover:text-foreground">
            Acceso restaurantes
          </Link>
        </div>
      </footer>
    </div>
  );
}
