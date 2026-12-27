import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarCheck,
  CalendarX2,
  Check,
  Clock,
  Plus,
  Armchair,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { AgendaPanel } from "@/components/agenda/agenda-panel";
import { EmptyState } from "@/components/common/empty-state";
import { Page, PageHeader, WorkspaceGate } from "@/components/layout/page";
import { ReservationDialog } from "@/components/reservations/reservation-dialog";
import { ReservationRow } from "@/components/reservations/reservation-row";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/data/piloto-store";
import { byTime, customerName, indexById, tableLabel } from "@/lib/data/selectors";
import { formatLongDate, nowTimeIn, plural } from "@/lib/domain/dates";
import { CHANNEL_LABEL } from "@/lib/domain/labels";
import { getTableStatus, toMinutes } from "@/lib/domain/rules";
import type { Reservation, ReservationChannel } from "@/lib/domain/types";
import { usaAgenda } from "@/lib/niches";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/panel")({
  head: () => ({
    meta: [
      { title: "Panel del día — Atendia" },
      {
        name: "description",
        content:
          "Resumen del día: reservas, mesas libres y ocupadas, próximas llegadas y cancelaciones.",
      },
      { property: "og:title", content: "Panel del día — Atendia" },
      {
        property: "og:description",
        content: "Resumen diario de reservas y ocupación de tu restaurante.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <WorkspaceGate>
      <PanelByNiche />
    </WorkspaceGate>
  ),
});

/** Restaurantes ven reservas y mesas; estética y otros ven su agenda de citas. */
function PanelByNiche() {
  const { restaurant } = useWorkspace();
  return usaAgenda(restaurant.niche) ? <AgendaPanel /> : <Dashboard />;
}

function Dashboard() {
  const ws = useWorkspace();
  const { reservations, tables, zones, customers, restaurant, hours, team, today, role } = ws;
  const [dialog, setDialog] = useState<{ open: boolean; reservation: Reservation | null }>({
    open: false,
    reservation: null,
  });

  const customerMap = useMemo(() => indexById(customers), [customers]);
  const tableMap = useMemo(() => indexById(tables), [tables]);
  const zoneMap = useMemo(() => indexById(zones), [zones]);

  const todays = useMemo(
    () => reservations.filter((r) => r.date === today).sort(byTime),
    [reservations, today],
  );
  const live = todays.filter((r) => r.status !== "cancelada" && r.status !== "no_presentada");
  const cancelled = todays.filter((r) => r.status === "cancelada" || r.status === "no_presentada");
  const guests = live.reduce((sum, r) => sum + r.partySize, 0);
  const activeTables = tables.filter((t) => t.active);
  const statuses = activeTables.map((t) => getTableStatus(t.id, reservations, today));
  const occupied = statuses.filter((s) => s === "ocupada").length;
  const reserved = statuses.filter((s) => s === "reservada").length;
  const free = statuses.filter((s) => s === "libre").length;

  const now = toMinutes(nowTimeIn(restaurant.timezone));
  const upcoming = todays
    .filter(
      (r) =>
        (r.status === "pendiente" || r.status === "confirmada") && toMinutes(r.time) >= now - 30,
    )
    .slice(0, 6);
  const seated = todays.filter((r) => r.status === "sentada");

  const hourly = useMemo(() => {
    const buckets = new Map<number, number>();
    for (const r of live) {
      const h = Math.floor(toMinutes(r.time) / 60);
      buckets.set(h, (buckets.get(h) ?? 0) + r.partySize);
    }
    if (buckets.size === 0) return [];
    const hs = [...buckets.keys()];
    const min = Math.min(...hs);
    const max = Math.max(...hs);
    return Array.from({ length: max - min + 1 }, (_, i) => ({
      hora: `${String(min + i).padStart(2, "0")}:00`,
      comensales: buckets.get(min + i) ?? 0,
    }));
  }, [live]);

  const channels = useMemo(() => {
    const counts = new Map<ReservationChannel, number>();
    for (const r of live) counts.set(r.channel, (counts.get(r.channel) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [live]);

  const setup = [
    { label: "Datos del restaurante", done: Boolean(restaurant.name), tab: "restaurante" as const },
    { label: "Horarios de apertura", done: hours.some((d) => !d.closed), tab: "horarios" as const },
    { label: "Zonas y mesas", done: tables.length > 0, tab: "mesas" as const },
    { label: "Equipo", done: team.length > 1, tab: "equipo" as const },
  ];
  const setupPending = role !== "empleado" && setup.some((s) => !s.done);

  const openNew = () => setDialog({ open: true, reservation: null });

  return (
    <Page>
      <PageHeader
        eyebrow={formatLongDate(today)}
        title={
          restaurant.name ? (
            <>
              Hoy en <em className="text-primary">{restaurant.name}</em>
            </>
          ) : (
            "Panel del día"
          )
        }
        description="Lo esencial del servicio de hoy, de un vistazo."
        actions={
          <Button onClick={openNew}>
            <Plus /> Nueva reserva
          </Button>
        }
      />

      {setupPending && (
        <section className="surface mb-6 overflow-hidden">
          <div className="grid gap-0 md:grid-cols-[1fr_2fr]">
            <div className="bg-primary p-6 text-primary-foreground">
              <p className="text-xs uppercase tracking-[0.12em] opacity-70">Primeros pasos</p>
              <p className="mt-2 font-display text-3xl leading-tight">Prepara tu restaurante</p>
              <p className="mt-2 text-sm opacity-80">
                {setup.filter((s) => s.done).length} de {setup.length} completados
              </p>
            </div>
            <ol className="grid divide-y sm:grid-cols-2 sm:divide-y-0">
              {setup.map((step, i) => (
                <li key={step.label} className="sm:border-l sm:[&:nth-child(n+3)]:border-t">
                  <Link
                    to="/configuracion"
                    search={{ tab: step.tab }}
                    className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-muted/60"
                  >
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                        step.done
                          ? "border-primary bg-primary text-primary-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {step.done ? <Check className="size-3.5" /> : i + 1}
                    </span>
                    <span
                      className={cn(
                        "flex-1 text-sm",
                        step.done && "text-muted-foreground line-through",
                      )}
                    >
                      {step.label}
                    </span>
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Stat
          icon={CalendarCheck}
          label="Reservas hoy"
          value={live.length}
          sub={plural(guests, "comensal", "comensales")}
        />
        <Stat
          icon={Armchair}
          label="Mesas ocupadas"
          value={occupied}
          sub={activeTables.length ? `de ${activeTables.length} mesas` : "Sin mesas creadas"}
          tone="occupied"
        />
        <Stat
          icon={Clock}
          label="Disponibles"
          value={free}
          sub={reserved ? plural(reserved, "reservada", "reservadas") : "Ninguna reservada"}
          tone="free"
        />
        <Stat
          icon={CalendarX2}
          label="Cancelaciones"
          value={cancelled.length}
          sub={cancelled.length ? "Hoy" : "Ninguna hoy"}
          tone="cancelled"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="surface overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="font-medium">Próximas reservas</h2>
              <p className="text-xs text-muted-foreground">Pendientes y confirmadas de hoy</p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/reservas">
                Ver todas <ArrowRight />
              </Link>
            </Button>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="No hay más reservas para hoy"
              description="Las reservas que crees aparecerán aquí por orden de llegada."
              action={
                <Button variant="outline" size="sm" onClick={openNew}>
                  <Plus /> Añadir reserva
                </Button>
              }
              compact
            />
          ) : (
            <div className="divide-y">
              {upcoming.map((r) => (
                <ReservationRow
                  key={r.id}
                  reservation={r}
                  customer={customerName(r.customerId, customerMap)}
                  table={tableLabel(r.tableId, tableMap, zoneMap)}
                  onClick={() => setDialog({ open: true, reservation: r })}
                />
              ))}
            </div>
          )}
        </section>

        <section className="surface p-5">
          <h2 className="font-medium">Ocupación de sala</h2>
          <p className="text-xs text-muted-foreground">Estado actual de las mesas</p>
          {activeTables.length === 0 ? (
            <EmptyState
              icon={Armchair}
              title="Sin mesas"
              description="Crea zonas y mesas para ver la ocupación."
              action={
                <Button variant="outline" size="sm" asChild>
                  <Link to="/configuracion" search={{ tab: "mesas" }}>
                    Configurar mesas
                  </Link>
                </Button>
              }
              compact
            />
          ) : (
            <>
              <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-muted">
                <div
                  className="bg-occupied"
                  style={{ width: `${(occupied / activeTables.length) * 100}%` }}
                />
                <div
                  className="bg-reserved"
                  style={{ width: `${(reserved / activeTables.length) * 100}%` }}
                />
                <div
                  className="bg-free"
                  style={{ width: `${(free / activeTables.length) * 100}%` }}
                />
              </div>
              <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
                <Legend label="Ocupadas" value={occupied} className="bg-occupied" />
                <Legend label="Reservadas" value={reserved} className="bg-reserved" />
                <Legend label="Libres" value={free} className="bg-free" />
              </dl>
              {seated.length > 0 && (
                <div className="mt-6 border-t pt-4">
                  <p className="eyebrow mb-2">En mesa ahora</p>
                  <ul className="space-y-1.5 text-sm">
                    {seated.slice(0, 5).map((r) => (
                      <li key={r.id} className="flex justify-between gap-2">
                        <span className="truncate">{customerName(r.customerId, customerMap)}</span>
                        <span className="shrink-0 text-muted-foreground">
                          {tableLabel(r.tableId, tableMap, zoneMap)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <Button variant="soft" size="sm" className="mt-6 w-full" asChild>
                <Link to="/mesas">Abrir plano de mesas</Link>
              </Button>
            </>
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="surface p-5">
          <h2 className="font-medium">Actividad por hora</h2>
          <p className="text-xs text-muted-foreground">Comensales previstos hoy</p>
          {hourly.length === 0 ? (
            <EmptyState icon={Users} title="Sin actividad todavía" compact />
          ) : (
            <div className="mt-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourly} margin={{ left: -24, right: 4, top: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--color-border)" />
                  <XAxis
                    dataKey="hora"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    stroke="var(--color-muted-foreground)"
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    stroke="var(--color-muted-foreground)"
                  />
                  <Tooltip
                    cursor={{ fill: "var(--color-muted)" }}
                    contentStyle={{
                      background: "var(--color-popover)",
                      border: "1px solid var(--color-border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="comensales" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="surface p-5">
          <h2 className="font-medium">Canales de reserva</h2>
          <p className="text-xs text-muted-foreground">Procedencia de las reservas de hoy</p>
          {channels.length === 0 ? (
            <EmptyState icon={CalendarCheck} title="Sin datos de hoy" compact />
          ) : (
            <ul className="mt-5 space-y-3">
              {channels.map(([ch, n]) => (
                <li key={ch}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{CHANNEL_LABEL[ch]}</span>
                    <span className="tabular text-muted-foreground">{n}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${(n / live.length) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {cancelled.length > 0 && (
            <div className="mt-6 border-t pt-4">
              <p className="eyebrow mb-2">Cancelaciones de hoy</p>
              <ul className="space-y-1.5 text-sm">
                {cancelled.map((r) => (
                  <li key={r.id} className="flex justify-between gap-2 text-muted-foreground">
                    <span className="truncate">{customerName(r.customerId, customerMap)}</span>
                    <span className="font-mono tabular">{r.time}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <ReservationDialog
        open={dialog.open}
        reservation={dialog.reservation}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
    </Page>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: number;
  sub: string;
  tone?: "occupied" | "free" | "cancelled";
}) {
  return (
    <div className="surface p-4 md:p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <Icon
          className={cn(
            "size-4",
            tone === "occupied" && "text-occupied",
            tone === "free" && "text-free",
            tone === "cancelled" && "text-cancelled",
            !tone && "text-primary",
          )}
        />
      </div>
      <p className="mt-3 font-figure text-5xl leading-none">{value}</p>
      <p className="mt-2 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function Legend({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className={cn("size-2 rounded-full", className)} />
        {label}
      </dt>
      <dd className="mt-1 font-figure text-3xl">{value}</dd>
    </div>
  );
}
