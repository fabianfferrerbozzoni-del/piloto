import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Plus, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";

import { CustomerDialog } from "@/components/customers/customer-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { Page, PageHeader, WorkspaceGate } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/lib/data/piloto-store";
import { initials } from "@/lib/data/selectors";
import { formatShortDate } from "@/lib/domain/dates";
import { normalizePhone } from "@/lib/domain/rules";

export const Route = createFileRoute("/_authenticated/clientes/")({
  head: () => ({
    meta: [
      { title: "Clientes — Atendia" },
      {
        name: "description",
        content: "Fichas de clientes con contacto, historial de reservas y notas.",
      },
      { property: "og:title", content: "Clientes — Atendia" },
      {
        property: "og:description",
        content: "Conoce a tus clientes: contacto, visitas y preferencias.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <WorkspaceGate>
      <ClientesPage />
    </WorkspaceGate>
  ),
});

function ClientesPage() {
  const { customers, reservations } = useWorkspace();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const stats = useMemo(() => {
    const m = new Map<string, { visits: number; last: string | null; cancelled: number }>();
    for (const r of reservations) {
      const e = m.get(r.customerId) ?? { visits: 0, last: null, cancelled: 0 };
      if (r.status === "completada" || r.status === "sentada") {
        e.visits += 1;
        if (!e.last || r.date > e.last) e.last = r.date;
      }
      if (r.status === "cancelada" || r.status === "no_presentada") e.cancelled += 1;
      m.set(r.customerId, e);
    }
    return m;
  }, [reservations]);

  const q = query.trim().toLowerCase();
  const qp = normalizePhone(query);
  const list = customers
    .filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (qp.length >= 3 && normalizePhone(c.phone).includes(qp)),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  return (
    <Page>
      <PageHeader
        eyebrow="Clientes"
        title="Cartera de clientes"
        description="Cada reserva crea o actualiza la ficha del cliente automáticamente."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus /> Nuevo cliente
          </Button>
        }
      />

      <div className="relative mb-4 sm:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre, teléfono o correo"
          className="bg-card pl-9"
        />
      </div>

      <section className="surface overflow-hidden">
        {list.length === 0 ? (
          <EmptyState
            icon={Users}
            title={customers.length === 0 ? "Todavía no hay clientes" : "Sin resultados"}
            description={
              customers.length === 0
                ? "Se añadirán al crear reservas, o puedes crearlos manualmente."
                : "Prueba con otra búsqueda."
            }
          />
        ) : (
          <>
            <div className="hidden grid-cols-[2fr_1.3fr_1.5fr_0.7fr_1fr_auto] gap-4 border-b bg-muted/40 px-5 py-2.5 md:grid">
              {["Cliente", "Teléfono", "Correo", "Visitas", "Última visita", ""].map((h) => (
                <span key={h} className="eyebrow">
                  {h}
                </span>
              ))}
            </div>
            <ul className="divide-y">
              {list.map((c) => {
                const s = stats.get(c.id);
                return (
                  <li key={c.id}>
                    <Link
                      to="/clientes/$clienteId"
                      params={{ clienteId: c.id }}
                      className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 md:grid-cols-[2fr_1.3fr_1.5fr_0.7fr_1fr_auto] md:gap-4 md:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-3 md:col-auto">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
                          {initials(c.name)}
                        </span>
                        <span className="hidden truncate font-medium md:inline">{c.name}</span>
                      </div>
                      <div className="min-w-0 md:hidden">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{c.phone}</p>
                      </div>
                      <span className="hidden truncate font-mono text-sm tabular text-muted-foreground md:inline">
                        {c.phone}
                      </span>
                      <span className="hidden truncate text-sm text-muted-foreground md:inline">
                        {c.email || "—"}
                      </span>
                      <span className="hidden text-sm tabular md:inline">{s?.visits ?? 0}</span>
                      <span className="hidden text-sm text-muted-foreground md:inline">
                        {s?.last ? formatShortDate(s.last) : "—"}
                      </span>
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <CustomerDialog
        open={open}
        onOpenChange={setOpen}
        onSaved={(c) => navigate({ to: "/clientes/$clienteId", params: { clienteId: c.id } })}
      />
    </Page>
  );
}
