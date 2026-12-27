import { Link, createFileRoute } from "@tanstack/react-router";
import { Armchair, CalendarPlus, LogOut, Settings2, UserPlus, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/common/empty-state";
import { ReservationStatusBadge, TableStatusBadge } from "@/components/common/status-badge";
import { Page, PageHeader, WorkspaceGate } from "@/components/layout/page";
import {
  ReservationDialog,
  type ReservationDefaults,
} from "@/components/reservations/reservation-dialog";
import { TableShape } from "@/components/tables/table-shape";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useWorkspace } from "@/lib/data/piloto-store";
import { byTime, customerName, indexById } from "@/lib/data/selectors";
import { nowTimeIn } from "@/lib/domain/dates";
import { SHAPE_LABEL } from "@/lib/domain/labels";
import { getTableStatus } from "@/lib/domain/rules";
import type { Reservation, TableStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

import { RestaurantOnly } from "./-wrong-niche";

export const Route = createFileRoute("/_authenticated/mesas")({
  head: () => ({
    meta: [
      { title: "Plano de mesas — Atendia" },
      {
        name: "description",
        content: "Plano de sala por zonas con el estado de cada mesa: libre, ocupada o reservada.",
      },
      { property: "og:title", content: "Plano de mesas — Atendia" },
      {
        property: "og:description",
        content: "Visualiza la sala y el estado de cada mesa en tiempo real.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <WorkspaceGate>
      <RestaurantOnly>
        <MesasPage />
      </RestaurantOnly>
    </WorkspaceGate>
  ),
});

const ALL = "__all__";

function MesasPage() {
  const { zones, tables, reservations, customers, today, actions, restaurant } = useWorkspace();
  const [zone, setZone] = useState<string>(ALL);
  const [statusFilter, setStatusFilter] = useState<TableStatus | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{
    open: boolean;
    reservation: Reservation | null;
    defaults?: ReservationDefaults;
  }>({ open: false, reservation: null });

  const customerMap = useMemo(() => indexById(customers), [customers]);
  const sortedZones = useMemo(() => [...zones].sort((a, b) => a.sortOrder - b.sortOrder), [zones]);

  const statusOf = (id: string) => getTableStatus(id, reservations, today);
  const todayAt = (tableId: string) =>
    reservations
      .filter((r) => r.tableId === tableId && r.date === today && r.status !== "cancelada")
      .sort(byTime);

  const counts = { libre: 0, ocupada: 0, reservada: 0 };
  for (const t of tables) if (t.active) counts[statusOf(t.id)] += 1;

  const visibleZones = zone === ALL ? sortedZones : sortedZones.filter((z) => z.id === zone);
  const selected = selectedId ? tables.find((t) => t.id === selectedId) : undefined;
  const selectedRes = selected ? todayAt(selected.id) : [];

  if (zones.length === 0 || tables.length === 0) {
    return (
      <Page>
        <PageHeader eyebrow="Sala" title="Plano de mesas" />
        <div className="surface floor-grid">
          <EmptyState
            icon={Armchair}
            title={zones.length === 0 ? "Aún no hay zonas" : "Aún no hay mesas"}
            description="Crea las zonas de tu local (sala, terraza, barra…) y sus mesas para ver el plano."
            action={
              <Button asChild>
                <Link to="/configuracion" search={{ tab: "mesas" }}>
                  <Settings2 /> Configurar zonas y mesas
                </Link>
              </Button>
            }
          />
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Sala"
        title="Plano de mesas"
        description="Toca una mesa para ver sus reservas de hoy, sentar clientes o liberarla."
        actions={
          <Button variant="outline" asChild>
            <Link to="/configuracion" search={{ tab: "mesas" }}>
              <Settings2 /> Gestionar zonas y mesas
            </Link>
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {[{ id: ALL, name: "Todas las zonas" }, ...sortedZones].map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => setZone(z.id)}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                zone === z.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {z.name}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {(["libre", "reservada", "ocupada"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter((f) => (f === s ? null : s))}
              className={cn(
                "flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-sm transition-opacity",
                statusFilter && statusFilter !== s && "opacity-40",
              )}
            >
              <TableStatusBadge status={s} className="px-0 bg-transparent" />
              <span className="font-mono tabular">{counts[s]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        {visibleZones.map((z) => {
          const zt = tables
            .filter((t) => t.zoneId === z.id)
            .filter((t) => !statusFilter || statusOf(t.id) === statusFilter)
            .sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
          return (
            <section key={z.id} className="surface overflow-hidden">
              <div className="flex items-center justify-between border-b px-5 py-3">
                <h2 className="font-display text-2xl">{z.name}</h2>
                <p className="text-xs text-muted-foreground">
                  {tables.filter((t) => t.zoneId === z.id).length} mesas ·{" "}
                  {tables.filter((t) => t.zoneId === z.id).reduce((s, t) => s + t.capacity, 0)}{" "}
                  plazas
                </p>
              </div>
              <div className="floor-grid flex min-h-44 flex-wrap content-start items-center justify-center gap-4 p-6 sm:justify-start sm:gap-6 sm:p-8">
                {zt.length === 0 ? (
                  <p className="w-full text-center text-sm text-muted-foreground">
                    {statusFilter ? "Ninguna mesa con este estado." : "Esta zona no tiene mesas."}
                  </p>
                ) : (
                  zt.map((t) => {
                    const st = statusOf(t.id);
                    const next = todayAt(t.id).find(
                      (r) => r.status === "confirmada" || r.status === "pendiente",
                    );
                    return (
                      <TableShape
                        key={t.id}
                        table={t}
                        status={st}
                        caption={st === "reservada" ? next?.time : undefined}
                        selected={selectedId === t.id}
                        onClick={() => setSelectedId(t.id)}
                      />
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      <Sheet open={Boolean(selected)} onOpenChange={(o) => !o && setSelectedId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selected && (
            <>
              <SheetHeader className="text-left">
                <p className="eyebrow">{zones.find((z) => z.id === selected.zoneId)?.name}</p>
                <SheetTitle className="font-display text-4xl font-normal">
                  {selected.name}
                </SheetTitle>
                <SheetDescription className="flex flex-wrap items-center gap-2">
                  <TableStatusBadge status={statusOf(selected.id)} />
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" /> {selected.capacity} plazas
                  </span>
                  <span>· {SHAPE_LABEL[selected.shape]}</span>
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 grid grid-cols-2 gap-2">
                <Button
                  variant="soft"
                  onClick={() =>
                    setDialog({
                      open: true,
                      reservation: null,
                      defaults: {
                        date: today,
                        time: nowTimeIn(restaurant.timezone),
                        tableId: selected.id,
                        status: "sentada",
                        channel: "presencial",
                      },
                    })
                  }
                >
                  <UserPlus /> Sentar sin reserva
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    setDialog({
                      open: true,
                      reservation: null,
                      defaults: { date: today, tableId: selected.id },
                    })
                  }
                >
                  <CalendarPlus /> Reservar
                </Button>
              </div>

              <div className="mt-8">
                <p className="eyebrow mb-3">Hoy en esta mesa</p>
                {selectedRes.length === 0 ? (
                  <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                    Sin reservas para hoy.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedRes.map((r) => (
                      <li key={r.id} className="rounded-lg border bg-card p-3">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            className="min-w-0 text-left"
                            onClick={() => setDialog({ open: true, reservation: r })}
                          >
                            <p className="truncate font-medium">
                              <span className="mr-2 font-mono tabular">{r.time}</span>
                              {customerName(r.customerId, customerMap)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {r.partySize} comensales
                            </p>
                          </button>
                          <ReservationStatusBadge status={r.status} />
                        </div>
                        {(r.status === "pendiente" || r.status === "confirmada") && (
                          <Button
                            size="sm"
                            className="mt-3 w-full"
                            onClick={async () => {
                              await actions.setReservationStatus(r.id, "sentada");
                              toast.success("Clientes sentados");
                            }}
                          >
                            <Armchair /> Sentar ahora
                          </Button>
                        )}
                        {r.status === "sentada" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-3 w-full"
                            onClick={async () => {
                              await actions.setReservationStatus(r.id, "completada");
                              toast.success("Mesa liberada");
                            }}
                          >
                            <LogOut /> Liberar mesa
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <ReservationDialog
        open={dialog.open}
        reservation={dialog.reservation}
        {...(dialog.defaults ? { defaults: dialog.defaults } : {})}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
    </Page>
  );
}
