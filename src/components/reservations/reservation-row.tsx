import { Users } from "lucide-react";

import { ReservationStatusBadge } from "@/components/common/status-badge";
import { CHANNEL_LABEL } from "@/lib/domain/labels";
import type { Reservation } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export function ReservationRow({
  reservation,
  customer,
  table,
  showDate,
  onClick,
}: {
  reservation: Reservation;
  customer: string;
  table: string;
  showDate?: string;
  onClick?: () => void;
}) {
  const dimmed = reservation.status === "cancelada" || reservation.status === "no_presentada";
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
          {reservation.time}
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
          {table} · {CHANNEL_LABEL[reservation.channel]}
          {reservation.notes && <span className="italic"> · {reservation.notes}</span>}
        </p>
      </div>
      <div className="hidden items-center gap-1 text-sm text-muted-foreground tabular sm:flex">
        <Users className="size-3.5" />
        {reservation.partySize}
      </div>
      <ReservationStatusBadge status={reservation.status} />
    </button>
  );
}
