import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Armchair, Clock, Store, Users } from "lucide-react";

import { Page, PageHeader, WorkspaceGate } from "@/components/layout/page";
import { HoursEditor } from "@/components/settings/hours-editor";
import { RestaurantForm } from "@/components/settings/restaurant-form";
import { TeamManager } from "@/components/settings/team-manager";
import { ZonesTablesManager } from "@/components/settings/zones-tables-manager";
import { useWorkspace } from "@/lib/data/piloto-store";
import { NEGOCIO, usaAgenda } from "@/lib/niches";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "restaurante", label: "Restaurante", icon: Store },
  { id: "horarios", label: "Horarios", icon: Clock },
  { id: "mesas", label: "Zonas y mesas", icon: Armchair },
  { id: "equipo", label: "Equipo y permisos", icon: Users },
] as const;

type Tab = (typeof TABS)[number]["id"];

const isTab = (v: unknown): v is Tab => TABS.some((t) => t.id === v);

export const Route = createFileRoute("/_authenticated/configuracion")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } =>
    isTab(s["tab"]) ? { tab: s["tab"] } : {},
  head: () => ({
    meta: [
      { title: "Configuración — Atendia" },
      {
        name: "description",
        content: "Datos del restaurante, horarios, zonas y mesas, equipo y permisos.",
      },
      { property: "og:title", content: "Configuración — Atendia" },
      { property: "og:description", content: "Ajusta tu restaurante: horarios, sala y equipo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <WorkspaceGate>
      <ConfiguracionPage />
    </WorkspaceGate>
  ),
});

function ConfiguracionPage() {
  const { tab = "restaurante" } = Route.useSearch();
  const navigate = useNavigate({ from: "/configuracion" });
  const { restaurant } = useWorkspace();
  const agenda = usaAgenda(restaurant.niche);
  const nombre = NEGOCIO[restaurant.niche].nombre;
  // Los negocios de agenda no tienen zonas ni mesas: sus servicios están en "Servicios y equipo".
  const tabs = agenda ? TABS.filter((t) => t.id !== "mesas") : TABS;

  return (
    <Page>
      <PageHeader
        eyebrow="Ajustes"
        title="Configuración"
        description={`Todo lo que define cómo funciona tu ${nombre} en Atendia.`}
      />
      <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
        <nav
          className="-mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:flex-col"
          aria-label="Secciones de configuración"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => navigate({ search: { tab: t.id }, replace: true })}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                tab === t.id
                  ? "bg-card font-medium text-foreground shadow-card ring-1 ring-border"
                  : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
              )}
            >
              <t.icon className={cn("size-4", tab === t.id && "text-primary")} />
              {t.id === "restaurante" ? (agenda ? "Negocio" : t.label) : t.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {tab === "restaurante" && <RestaurantForm />}
          {tab === "horarios" && <HoursEditor />}
          {tab === "mesas" && !agenda && <ZonesTablesManager />}
          {tab === "equipo" && <TeamManager />}
        </div>
      </div>
    </Page>
  );
}
