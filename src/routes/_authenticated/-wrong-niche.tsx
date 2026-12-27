import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/data/piloto-store";
import { usaAgenda } from "@/lib/niches";

/** Shown when a screen of another business type is opened by URL. */
export function WrongNiche({ to, label }: { to: "/reservas" | "/agenda"; label: string }) {
  return (
    <Page>
      <div className="surface mx-auto max-w-xl p-8 text-center">
        <h1 className="font-display text-3xl">Esta sección no es de tu tipo de negocio</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Usa el menú para ir a las secciones de tu negocio.
        </p>
        <Button asChild className="mt-6">
          <Link to={to}>{label}</Link>
        </Button>
      </div>
    </Page>
  );
}

/** Wraps restaurant-only screens (reservas, mesas); agenda businesses are sent to their agenda. */
export function RestaurantOnly({ children }: { children: ReactNode }) {
  const { restaurant } = useWorkspace();
  if (usaAgenda(restaurant.niche)) return <WrongNiche to="/agenda" label="Ir a la agenda" />;
  return <>{children}</>;
}
