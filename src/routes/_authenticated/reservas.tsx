import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { es } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight, List, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/common/empty-state";
import { Page, PageHeader, WorkspaceGate } from "@/components/layout/page";
import { ReservationDialog } from "@/components/reservations/reservation-dialog";
import { ReservationRow } from "@/components/reservations/reservation-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/lib/data/piloto-store";
import { byTime, customerName, indexById, tableLabel } from "@/lib/data/selectors";
import { formatLongDate, plural, toISODate } from "@/lib/domain/dates";
import { isActive, normalizePhone } from "@/lib/domain/rules";
import type { Reservation } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

type View = "listado" | "calendario";
type Filter = "todas" | "activas" | "canceladas";

interface ReservasSearch {
  vista?: View;
  fecha?: string;
}

import { RestaurantOnly } from "./-wrong-niche";

export const Route = createFileRoute("/_authenticated/reservas")({
  validateSearch: (s: Record<string, unknown>): ReservasSearch => {
    const out: ReservasSearch = {};
    if (s["vista"] === "listado" || s["vista"] === "calendario") out.vista = s["vista"];
    if (typeof s["fecha"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s["fecha"]))
      out.fecha = s["fecha"];
    return out;
  },
  head: () => ({
    meta: [
      { title: "Reservas — Atendia" },
      {
        name: "description",
        content: "Calendario y listado de reservas: crea, modifica y cancela reservas.",
      },
      { property: "og:title", content: "Reservas — Atendia" },
      {
        property: "og:description",
        content: "Gestiona las reservas de tu restaurante por día y por mes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <WorkspaceGate>
      <RestaurantOnly>
        <ReservasPage />
      </RestaurantOnly>
    </WorkspaceGate>
  ),
});

function ReservasPage() {
  const { reservations, customers, tables, zones, today } = useWorkspace();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/reservas" });
  const view: View = search.vista ?? "listado";
  const date = search.fecha ?? today;

  const [filter, setFilter] = useState<Filter>("todas");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<{ open: boolean; reservation: Reservation | null }>({
    open: false,
    reservation: null,
  });

  const customerMap = useMemo(() => indexById(customers), [customers]);
  const tableMap = useMemo(() => indexById(tables), [tables]);
  const zoneMap = useMemo(() => indexById(zones), [zones]);

  const setDate = (d: string) => navigate({ search: (s) => ({ ...s, fecha: d }) });
  const setView = (v: View) => navigate({ search: (s) => ({ ...s, vista: v }) });

  const q = query.trim().toLowerCase();
  const qPhone = normalizePhone(query);
  const matchesQuery = (r: Reservation) => {
    if (!q) return true;
    const c = customerMap.get(r.customerId);
    return (
      (c?.name.toLowerCase().includes(q) ?? false) ||
      (qPhone.length >= 3 && normalizePhone(c?.phone ?? "").includes(qPhone))
    );
  };

  const dayList = reservations
    .filter((r) => (q ? true : r.date === date))
    .filter(matchesQuery)
    .filter((r) =>
      filter === "todas"
        ? true
        : filter === "activas"
          ? isActive(r) || r.status === "completada"
          : !isActive(r) && r.status !== "completada",
    )
    .sort(byTime);

  const dayStats = reservations.filter(
    (r) => r.date === date && r.status !== "cancelada" && r.status !== "no_presentada",
  );

  return (
    <Page>
      <PageHeader
        eyebrow="Reservas"
        title="Libro de reservas"
        description="Consulta, crea y modifica reservas por día o en el calendario mensual."
        actions={
          <Button onClick={() => setDialog({ open: true, reservation: null })}>
            <Plus /> Nueva reserva
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg border bg-card p-1">
          {(
            [
              ["listado", "Listado", List],
              ["calendario", "Calendario", CalendarDays],
            ] as const
          ).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
                view === v
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        {view === "listado" && (
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre o teléfono"
              className="bg-card pl-9"
            />
          </div>
        )}
      </div>

      {view === "listado" ? (
        <section className="surface overflow-hidden">
          <div className="flex flex-col gap-3 border-b px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            {q ? (
              <p className="text-sm">
                Resultados para <span className="font-medium">“{query}”</span> en todas las fechas
              </p>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Día anterior"
                  onClick={() => setDate(toISODate(addDays(parseISO(date), -1)))}
                >
                  <ChevronLeft />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Día siguiente"
                  onClick={() => setDate(toISODate(addDays(parseISO(date), 1)))}
                >
                  <ChevronRight />
                </Button>
                <div className="ml-1">
                  <p className="font-medium first-letter:uppercase">{formatLongDate(date)}</p>
                  <p className="text-xs text-muted-foreground">
                    {plural(dayStats.length, "reserva", "reservas")} ·{" "}
                    {plural(
                      dayStats.reduce((s, r) => s + r.partySize, 0),
                      "comensal",
                      "comensales",
                    )}
                  </p>
                </div>
                {date !== today && (
                  <Button variant="ghost" size="sm" onClick={() => setDate(today)}>
                    Hoy
                  </Button>
                )}
              </div>
            )}
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="h-8 w-auto bg-card text-xs"
                aria-label="Ir a fecha"
              />
              <div className="inline-flex rounded-md bg-muted p-0.5 text-xs">
                {(["todas", "activas", "canceladas"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={cn(
                      "rounded px-2.5 py-1 capitalize transition-colors",
                      filter === f
                        ? "bg-card text-foreground shadow-card"
                        : "text-muted-foreground",
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {dayList.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={q ? "Sin resultados" : "No hay reservas este día"}
              description={
                q
                  ? "Prueba con otro nombre o teléfono."
                  : "Crea una reserva para empezar a llenar el libro."
              }
              action={
                !q && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDialog({ open: true, reservation: null })}
                  >
                    <Plus /> Nueva reserva
                  </Button>
                )
              }
            />
          ) : (
            <div className="divide-y">
              {dayList.map((r) => (
                <ReservationRow
                  key={r.id}
                  reservation={r}
                  customer={customerName(r.customerId, customerMap)}
                  table={tableLabel(r.tableId, tableMap, zoneMap)}
                  {...(q ? { showDate: format(parseISO(r.date), "d MMM", { locale: es }) } : {})}
                  onClick={() => setDialog({ open: true, reservation: r })}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <MonthCalendar
          date={date}
          today={today}
          reservations={reservations}
          onPickDay={(d) => navigate({ search: { vista: "listado", fecha: d } })}
          onMonth={(d) => setDate(d)}
        />
      )}

      <ReservationDialog
        open={dialog.open}
        reservation={dialog.reservation}
        defaults={{ date }}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
      />
    </Page>
  );
}

function MonthCalendar({
  date,
  today,
  reservations,
  onPickDay,
  onMonth,
}: {
  date: string;
  today: string;
  reservations: Reservation[];
  onPickDay: (d: string) => void;
  onMonth: (d: string) => void;
}) {
  const anchor = parseISO(date);
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 }),
  });

  const perDay = useMemo(() => {
    const m = new Map<string, { count: number; guests: number; cancelled: number }>();
    for (const r of reservations) {
      const e = m.get(r.date) ?? { count: 0, guests: 0, cancelled: 0 };
      if (r.status === "cancelada" || r.status === "no_presentada") e.cancelled += 1;
      else {
        e.count += 1;
        e.guests += r.partySize;
      }
      m.set(r.date, e);
    }
    return m;
  }, [reservations]);

  const maxGuests = Math.max(1, ...[...perDay.values()].map((v) => v.guests));

  return (
    <section className="surface overflow-hidden">
      <div className="flex items-center justify-between border-b px-5 py-4">
        <p className="font-display text-3xl capitalize">
          {format(anchor, "MMMM yyyy", { locale: es })}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Mes anterior"
            onClick={() => onMonth(toISODate(addMonths(anchor, -1)))}
          >
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="sm" onClick={() => onMonth(today)}>
            Hoy
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Mes siguiente"
            onClick={() => onMonth(toISODate(addMonths(anchor, 1)))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 border-b bg-muted/50 text-center">
        {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
          <div key={d} className="eyebrow py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const iso = toISODate(d);
          const info = perDay.get(iso);
          const inMonth = isSameMonth(d, anchor);
          const isToday = iso === today;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onPickDay(iso)}
              className={cn(
                "relative flex min-h-20 flex-col items-start gap-1 border-b border-r p-2 text-left transition-colors hover:bg-accent/60 sm:min-h-28 sm:p-3 [&:nth-child(7n)]:border-r-0",
                !inMonth && "bg-muted/40 text-muted-foreground/60",
              )}
            >
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full text-sm tabular",
                  isToday && "bg-primary text-primary-foreground",
                )}
              >
                {format(d, "d")}
              </span>
              {info && info.count > 0 && (
                <div className="mt-auto w-full">
                  <p className="text-xs font-medium text-foreground">
                    {info.count}{" "}
                    <span className="hidden sm:inline">
                      {info.count === 1 ? "reserva" : "reservas"}
                    </span>
                  </p>
                  <p className="hidden text-[0.7rem] text-muted-foreground sm:block">
                    {info.guests} pax
                  </p>
                  <div className="mt-1 h-1 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${(info.guests / maxGuests) * 100}%` }}
                    />
                  </div>
                </div>
              )}
              {info && info.cancelled > 0 && (
                <span
                  className="absolute right-2 top-2 size-1.5 rounded-full bg-cancelled"
                  title={`${info.cancelled} canceladas`}
                />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
