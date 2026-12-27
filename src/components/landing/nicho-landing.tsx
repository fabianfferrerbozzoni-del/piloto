import { Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  LayoutGrid,
  Mic,
  PhoneCall,
  Users,
  ArrowRight,
  Clock,
  Sparkles,
} from "lucide-react";

import { LogoMark, Wordmark } from "@/components/layout/logo";
import { NICHOS, type NichoId } from "@/lib/niches";
import { LANDING } from "@/lib/landing-copy";
import { Button } from "@/components/ui/button";

const featureIcons = [Mic, CalendarCheck, LayoutGrid, Users];

export function NichoLanding({ nicho: nichoId }: { nicho: NichoId }) {
  const nicho = NICHOS[nichoId];
  const c = LANDING[nichoId];
  const demoTo = { to: "/probar/$nicho", params: { nicho: nichoId } } as const;
  return (
    <div className={`tema-${nichoId} min-h-screen bg-background text-foreground`}>
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <LogoMark className="size-8" />
            <Wordmark />
          </Link>
          <Link
            to="/"
            className="hidden text-sm text-muted-foreground hover:text-foreground md:inline"
          >
            Cambiar de sector
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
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
              <Link to="/auth" search={{ modo: "registro", nicho: nichoId }}>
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
                <Sparkles className="size-3.5 text-primary" /> {c.etiqueta}
              </span>
              <h1 className="mt-6 font-display text-5xl leading-[1.03] sm:text-6xl lg:text-7xl">
                {c.titulo1}
                <br />
                <em className="text-primary">{c.titulo2}</em>
              </h1>
              <p className="mt-6 max-w-xl text-lg text-muted-foreground">{c.intro}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="h-12 px-7 text-base">
                  <Link {...demoTo}>
                    <PhoneCall /> Hablar con el bot
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="h-12 px-7 text-base">
                  <Link to="/auth" search={{ modo: "registro", nicho: nichoId }}>
                    Crear mi cuenta <ArrowRight />
                  </Link>
                </Button>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">{c.notaDemo}</p>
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
                    {c.chat[0]}
                  </p>
                  <p className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-primary-foreground">
                    {c.chat[1]}
                  </p>
                  <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-secondary px-4 py-2.5">
                    {c.chat[2]}
                  </p>
                </div>
                <div className="mt-5 flex items-center gap-2 rounded-xl bg-reserved-soft px-4 py-3 text-sm text-reserved">
                  <Clock className="size-4" /> {c.anotada}
                </div>
              </div>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Ejemplo ilustrativo de una conversación
              </p>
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
              {c.features.map(({ title, text }, i) => {
                const Icon = featureIcons[i] ?? Mic;
                return (
                  <div key={title} className="rounded-2xl border border-border bg-background p-6">
                    <span className="inline-flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <Icon className="size-5" />
                    </span>
                    <h3 className="mt-5 font-medium">{title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Cómo funciona */}
        <section id="como-funciona" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <p className="text-sm font-medium text-primary">Cómo funciona</p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl">Tres pasos y listo.</h2>
            <ol className="mt-12 grid gap-8 md:grid-cols-3">
              {c.steps.map((s) => (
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
              {c.tecnologiaPara[0]} <em className="text-sidebar-primary">{c.tecnologiaPara[1]}</em>
            </h2>
            <div className="space-y-4 text-sidebar-muted">
              <p>{c.somos}</p>
              <p>
                Creemos que la tecnología tiene que ser simple: una recepcionista que contesta por
                ti y un panel claro donde ver tu agenda y tus clientes, sin cursos ni manuales.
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
              Habla con el bot ahora mismo o crea tu cuenta y da de alta tu{" "}
              {nicho.nombre.toLowerCase()} en unos minutos.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="h-12 px-7 text-base">
                <Link {...demoTo}>
                  <PhoneCall /> Hablar con el bot
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-12 px-7 text-base">
                <Link to="/auth" search={{ modo: "registro", nicho: nichoId }}>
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
            <span>Atendia · Citas y reservas con IA</span>
          </div>
          <Link to="/auth" className="hover:text-foreground">
            Acceso clientes
          </Link>
        </div>
      </footer>
    </div>
  );
}
