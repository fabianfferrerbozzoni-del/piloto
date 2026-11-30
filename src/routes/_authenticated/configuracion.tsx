import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Armchair, Clock, Lock, Store, Users } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { Page, PageHeader, WorkspaceGate } from "@/components/layout/page";
import { HoursEditor } from "@/components/settings/hours-editor";
import { RestaurantForm } from "@/components/settings/restaurant-form";
import { TeamManager } from "@/components/settings/team-manager";
import { ZonesTablesManager } from "@/components/settings/zones-tables-manager";
import { usePiloto } from "@/lib/data/piloto-store";
import { can, type Permission } from "@/lib/domain/rules";
import { cn } from "@/lib/utils";

const TABS = [
  {
    id: "restaurante",
    label: "Restaurante",
    icon: Store,
    permission: "configuracion.restaurante" as Permission,
  },
  {
    id: "horarios",
    label: "Horarios",
    icon: Clock,
    permission: "configuracion.restaurante" as Permission,
  },
  {
    id: "mesas",
    label: "Zonas y mesas",
    icon: Armchair,
    permission: "configuracion.mesas" as Permission,
  },
  {
    id: "equipo",
    label: "Equipo y permisos",
    icon: Users,
    permission: "equipo.gestionar" as Permission,
  },
] as const;

type Tab = (typeof TABS)[number]["id"];

const isTab = (v: unknown): v is Tab => TABS.some((t) => t.id === v);

export const Route = createFileRoute("/_authenticated/configuracion")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } =>
    isTab(s["tab"]) ? { tab: s["tab"] } : {},
  head: () => ({
    meta: [
      { title: "Configuración — Piloto" },
      {
        name: "description",
        content: "Datos del restaurante, horarios, zonas y mesas, equipo y permisos.",
      },
      { property: "og:title", content: "Configuración — Piloto" },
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
  const { tab: requested } = Route.useSearch();
  const navigate = useNavigate({ from: "/configuracion" });
  const { role } = usePiloto();
  const tabs = TABS.filter((t) => can(role, t.permission));
  const tab = tabs.find((t) => t.id === requested)?.id ?? tabs[0]?.id;

  if (!tab) {
    return (
      <Page>
        <EmptyState
          icon={Lock}
          title="No tienes acceso a la configuración"
          description="Pide a un propietario o administrador que haga estos cambios."
        />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Ajustes"
        title="Configuración"
        description="Todo lo que define cómo funciona tu restaurante en Piloto."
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
              {t.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {tab === "restaurante" && <RestaurantForm />}
          {tab === "horarios" && <HoursEditor />}
          {tab === "mesas" && <ZonesTablesManager />}
          {tab === "equipo" && <TeamManager />}
        </div>
      </div>
    </Page>
  );
}
