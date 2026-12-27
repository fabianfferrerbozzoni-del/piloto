import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, UtensilsCrossed, Scissors, Stethoscope } from "lucide-react";

import { LogoMark, Wordmark } from "@/components/layout/logo";
import { NICHO_LISTA, type NichoId } from "@/lib/niches";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Atendia — Recepcionista de IA para tu negocio" },
      {
        name: "description",
        content:
          "Atendia atiende las llamadas de tu negocio y gestiona tus reservas y citas. Elige tu sector.",
      },
      { property: "og:title", content: "Atendia — Recepcionista de IA" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const iconos: Record<NichoId, typeof UtensilsCrossed> = {
  restaurantes: UtensilsCrossed,
  estetica: Scissors,
  otros: Stethoscope,
};

function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <LogoMark className="size-8" />
            <Wordmark />
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to="/auth">Iniciar sesión</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-12">
        <h1 className="max-w-2xl font-display text-4xl sm:text-5xl">
          ¿Qué tipo de negocio tienes?
        </h1>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {NICHO_LISTA.map((n) => {
            const Icon = iconos[n.id];
            return (
              <Link
                key={n.id}
                to={n.ruta}
                className={`tema-${n.id} group flex aspect-square flex-col justify-between rounded-3xl border border-primary/20 bg-primary-soft p-7 shadow-float transition hover:-translate-y-1 hover:border-primary/50`}
              >
                <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Icon className="size-7" />
                </span>
                <div>
                  <h2 className="font-display text-3xl">{n.nombre}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{n.descripcion}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                    Entrar <ArrowRight className="size-4 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
