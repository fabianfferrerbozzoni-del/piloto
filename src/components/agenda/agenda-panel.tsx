import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarCheck, CalendarX2, Check, Clock, Plus, Scissors } from "lucide-react";
import { useMemo, useState } from "react";

import { EmptyState } from "@/components/common/empty-state";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/data/piloto-store";
import { indexById } from "@/lib/data/selectors";
import { byAppointmentTime, isActiveAppointment } from "@/lib/domain/appointments";
import { formatLongDate, nowTimeIn, plural } from "@/lib/domain/dates";
import { toMinutes } from "@/lib/domain/rules";
import type { Appointment } from "@/lib/domain/types";
import { NEGOCIO } from "@/lib/niches";
import { cn } from "@/lib/utils";

import { AppointmentDialog } from "./appointment-dialog";
import { AppointmentRow } from "./appointment-row";

/** Panel del día para negocios de agenda (estética y otros): el equivalente al panel de restaurante. */
export function AgendaPanel() {
  const { appointments, services, professionals, customers, restaurant, hours, team, today, role } =
    useWorkspace();
  const [dialog, setDialog] = useState<{ open: boolean; appointment: Appointment | null }>({
    open: false,
    appointment: null,
  });

  const customerMap = useMemo(() => indexById(customers), [customers]);
  const serviceMap = useMemo(() => indexById(services), [services]);
  const proMap = useMemo(() => indexById(professionals), [professionals]);

  const todays = useMemo(
    () => appointments.filter((a) => a.date === today).sort(byAppointmentTime),
    [appointments, today],
  );
  const live = todays.filter(isActiveAppointment);
  const cancelled = todays.filter((a) => !isActiveAppointment(a));
  const minutes = live.reduce((sum, a) => sum + a.durationMin, 0);
  const now = toMinutes(nowTimeIn(restaurant.timezone));
  const upcoming = live
    .filter(
      (a) =>
        (a.status === "pendiente" || a.status === "confirmada") && toMinutes(a.time) >= now - 15,
    )
    .slice(0, 6);
  const done = live.filter((a) => a.status === "completada").length;

  const textos = NEGOCIO[restaurant.niche];
  const setup = [
    {
      label: `Datos del ${textos.nombre}`,
      done: Boolean(restaurant.name),
      to: "/configuracion" as const,
    },
    {
      label: "Horarios de apertura",
      done: hours.some((d) => !d.closed),
      to: "/configuracion" as const,
      tab: "horarios" as const,
    },
    { label: "Servicios", done: services.length > 0, to: "/servicios" as const },
    {
      label: "Equipo",
      done: team.length > 1 || professionals.length > 0,
      to: "/servicios" as const,
    },
  ];
  const setupPending = role !== "empleado" && setup.some((s) => !s.done);

  const openNew = () => setDialog({ open: true, appointment: null });
  const row = (a: Appointment) => (
    <AppointmentRow
      key={a.id}
      appointment={a}
      customer={customerMap.get(a.customerId)?.name ?? "Cliente"}
      service={serviceMap.get(a.serviceId)?.name ?? "Sin servicio"}
      professional={proMap.get(a.professionalId)?.name ?? ""}
      onClick={() => setDialog({ open: true, appointment: a })}
    />
  );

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
        description="Las citas de hoy, de un vistazo."
        actions={
          <Button onClick={openNew}>
            <Plus /> Nueva cita
          </Button>
        }
      />

      {setupPending && (
        <section className="surface mb-6 overflow-hidden">
          <div className="grid gap-0 md:grid-cols-[1fr_2fr]">
            <div className="bg-primary p-6 text-primary-foreground">
              <p className="text-xs uppercase tracking-[0.12em] opacity-70">Primeros pasos</p>
              <p className="mt-2 font-display text-3xl leading-tight">Prepara tu {textos.nombre}</p>
              <p className="mt-2 text-sm opacity-80">
                {setup.filter((s) => s.done).length} de {setup.length} completados
              </p>
            </div>
            <ol className="grid divide-y sm:grid-cols-2 sm:divide-y-0">
              {setup.map((step, i) => (
                <li key={step.label} className="sm:border-l sm:[&:nth-child(n+3)]:border-t">
                  <Link
                    to={step.to}
                    {...(step.to === "/configuracion"
                      ? { search: { tab: "tab" in step ? step.tab : ("restaurante" as const) } }
                      : {})}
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
          label="Citas hoy"
          value={live.length}
          sub={plural(minutes, "minuto", "minutos")}
        />
        <Stat icon={Check} label="Atendidas" value={done} sub={`de ${live.length} citas`} />
        <Stat
          icon={Scissors}
          label="Servicios"
          value={services.filter((s) => s.active).length}
          sub={plural(professionals.filter((p) => p.active).length, "profesional", "profesionales")}
        />
        <Stat
          icon={CalendarX2}
          label="Canceladas hoy"
          value={cancelled.length}
          sub="Incluye no presentadas"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="surface overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="flex items-center gap-2 font-medium">
              <Clock className="size-4 text-primary" /> Próximas citas
            </h2>
            <Link to="/agenda" className="text-xs text-primary hover:underline">
              Ver agenda
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="Nada pendiente por hoy"
              description="Cuando entren citas nuevas aparecerán aquí."
            />
          ) : (
            <div className="divide-y">{upcoming.map(row)}</div>
          )}
        </section>

        <section className="surface overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="font-medium">Todas las de hoy</h2>
            <span className="text-xs text-muted-foreground">
              {plural(todays.length, "cita", "citas")}
            </span>
          </div>
          {todays.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="Sin citas hoy"
              description="Crea una cita o espera a que tu recepcionista las vaya llenando."
            />
          ) : (
            <div className="divide-y">{todays.map(row)}</div>
          )}
        </section>
      </div>

      <AppointmentDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        appointment={dialog.appointment}
        defaults={{ date: today }}
      />
    </Page>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Clock;
  label: string;
  value: number;
  sub: string;
}) {
  return (
    <div className="surface p-4 md:p-5">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-4 text-primary" /> {label}
      </div>
      <p className="mt-3 font-figure text-5xl leading-none">{value}</p>
      <p className="mt-2 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}
