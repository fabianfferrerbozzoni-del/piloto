import { createFileRoute } from "@tanstack/react-router";

import { ServicesTeamManager } from "@/components/agenda/services-team-manager";
import { Page, PageHeader, WorkspaceGate } from "@/components/layout/page";
import { useWorkspace } from "@/lib/data/piloto-store";
import { usaAgenda } from "@/lib/niches";

import { WrongNiche } from "./-wrong-niche";

export const Route = createFileRoute("/_authenticated/servicios")({
  head: () => ({
    meta: [
      { title: "Servicios y equipo — Atendia" },
      { name: "description", content: "Servicios que ofreces y profesionales que atienden." },
      { property: "og:title", content: "Servicios y equipo — Atendia" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: () => (
    <WorkspaceGate>
      <ServiciosPage />
    </WorkspaceGate>
  ),
});

function ServiciosPage() {
  const { restaurant } = useWorkspace();
  if (!usaAgenda(restaurant.niche)) return <WrongNiche to="/reservas" label="Ir a Reservas" />;
  return (
    <Page>
      <PageHeader
        eyebrow="Tu agenda"
        title="Servicios y equipo"
        description="Lo que ofreces, cuánto dura y quién lo atiende. Tu recepcionista usa esto para dar citas."
      />
      <ServicesTeamManager />
    </Page>
  );
}
