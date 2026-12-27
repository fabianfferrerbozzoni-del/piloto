import { ReservationStatusBadge } from "@/components/common/status-badge";
import { CHANNEL_LABEL } from "@/lib/domain/labels";
import type { Appointment } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export function AppointmentRow({
  appointment,
  customer,
  service,
  professional,
  showDate,
  onClick,
}: {
  appointment: Appointment;
  customer: string;
  service: string;
  professional: string;
  showDate?: string;
  onClick?: () => void;
}) {
  const dimmed = appointment.status === "cancelada" || appointment.status === "no_presentada";
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-muted/60 sm:px-5",
        dimmed && "opacity-60",
      )}
    >
      <div className="w-14 shrink-0">
        <p className="font-mono text-base font-medium tabular text-foreground">
          {appointment.time}
        </p>
        {showDate && <p className="text-[0.7rem] text-muted-foreground">{showDate}</p>}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate font-medium",
            dimmed && "line-through decoration-muted-foreground/50",
          )}
        >
          {customer}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {service}
          {professional && ` · ${professional}`} · {CHANNEL_LABEL[appointment.channel]}
          {appointment.notes && <span className="italic"> · {appointment.notes}</span>}
        </p>
      </div>
      <span className="hidden text-sm text-muted-foreground tabular sm:inline">
        {appointment.durationMin} min
      </span>
      <ReservationStatusBadge status={appointment.status} />
    </button>
  );
}
