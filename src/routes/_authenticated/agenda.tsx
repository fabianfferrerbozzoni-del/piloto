import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { addDays, parseISO } from "date-fns";
import { CalendarClock, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { AppointmentDialog } from "@/components/agenda/appointment-dialog";
import { AppointmentRow } from "@/components/agenda/appointment-row";
import { EmptyState } from "@/components/common/empty-state";
import { Page, PageHeader, WorkspaceGate } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspace } from "@/lib/data/piloto-store";
import { indexById } from "@/lib/data/selectors";
import { byAppointmentTime } from "@/lib/domain/appointments";
import { formatLongDate, plural, toISODate } from "@/lib/domain/dates";
import type { Appointment } from "@/lib/domain/types";
import { usaAgenda } from "@/lib/niches";

import { WrongNiche } from "./-wrong-niche";

export const Route = createFileRoute("/_authenticated/agenda")({
  validateSearch: (s: Record<string, unknown>): { fecha?: string } =>
    typeof s["fecha"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s["fecha"])
      ? { fecha: s["fecha"] }
      : {},
  head: () => ({
    meta: [
      { title: "Agenda de citas — Atendia" },
      { name: "description", content: "Agenda de citas por día, profesional y servicio." },
      { property: "og:title", content: "Agenda de citas — Atendia" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: () => (
    <WorkspaceGate>
      <AgendaPage />
    </WorkspaceGate>
  ),
});

const SIN_ASIGNAR = "";

function AgendaPage() {
  const { restaurant, appointments, services, professionals, customers, today } = useWorkspace();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/agenda" });
  const date = search.fecha ?? today;
  const [dialog, setDialog] = useState<{
    open: boolean;
    appointment: Appointment | null;
    professionalId?: string;
  }>({ open: false, appointment: null });

  const customerMap = useMemo(() => indexById(customers), [customers]);
  const serviceMap = useMemo(() => indexById(services), [services]);
  const proMap = useMemo(() => indexById(professionals), [professionals]);

  const day = useMemo(
    () => appointments.filter((a) => a.date === date).sort(byAppointmentTime),
    [appointments, date],
  );

  if (!usaAgenda(restaurant.niche)) return <WrongNiche to="/reservas" label="Ir a Reservas" />;

  const go = (iso: string) => navigate({ search: { fecha: iso }, replace: true });
  const shift = (days: number) => go(toISODate(addDays(parseISO(date), days)));

  // One column per active professional, plus appointments without one (or with a removed one).
  const groups = [
    ...professionals
      .filter((p) => p.active || day.some((a) => a.professionalId === p.id))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => ({ id: p.id, name: p.name })),
    { id: SIN_ASIGNAR, name: "Sin asignar" },
  ]
    .map((g) => ({
      ...g,
      items: day.filter((a) =>
        g.id === SIN_ASIGNAR ? !proMap.has(a.professionalId) : a.professionalId === g.id,
      ),
    }))
    .filter((g) => g.id !== SIN_ASIGNAR || g.items.length > 0 || professionals.length === 0);

  return (
    <Page>
      <PageHeader
        eyebrow={formatLongDate(date)}
        title="Agenda"
        description={`${plural(day.length, "cita", "citas")} este día.`}
        actions={
          <Button onClick={() => setDialog({ open: true, appointment: null })}>
            <Plus /> Nueva cita
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Día anterior" onClick={() => shift(-1)}>
          <ChevronLeft />
        </Button>
        <Input
          type="date"
          aria-label="Fecha"
          className="w-44"
          value={date}
          onChange={(e) => e.target.value && go(e.target.value)}
        />
        <Button variant="outline" size="icon" aria-label="Día siguiente" onClick={() => shift(1)}>
          <ChevronRight />
        </Button>
        {date !== today && (
          <Button variant="ghost" onClick={() => go(today)}>
            Hoy
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {groups.map((g) => (
          <section key={g.id || "sin"} className="surface overflow-hidden">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <h2 className="font-medium">{g.name}</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDialog({ open: true, appointment: null, professionalId: g.id })}
              >
                <Plus /> Cita
              </Button>
            </div>
            {g.items.length === 0 ? (
              <EmptyState compact icon={CalendarClock} title="Sin citas" />
            ) : (
              <div className="divide-y">
                {g.items.map((a) => (
                  <AppointmentRow
                    key={a.id}
                    appointment={a}
                    customer={customerMap.get(a.customerId)?.name ?? "Cliente"}
                    service={serviceMap.get(a.serviceId)?.name ?? "Sin servicio"}
                    professional=""
                    onClick={() => setDialog({ open: true, appointment: a })}
                  />
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      <AppointmentDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        appointment={dialog.appointment}
        defaults={{
          date,
          ...(dialog.professionalId ? { professionalId: dialog.professionalId } : {}),
        }}
      />
    </Page>
  );
}
