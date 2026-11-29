import { cva } from "class-variance-authority";

import { RESERVATION_STATUS_LABEL, TABLE_STATUS_LABEL } from "@/lib/domain/labels";
import type { ReservationStatus, TableStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const tone = cva(
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      tone: {
        free: "bg-free-soft text-free",
        occupied: "bg-occupied-soft text-occupied",
        reserved: "bg-reserved-soft text-reserved",
        pending: "bg-pending-soft text-pending",
        cancelled: "bg-cancelled-soft text-cancelled",
        done: "bg-done-soft text-done",
      },
    },
  },
);

const dot = cva("size-1.5 rounded-full", {
  variants: {
    tone: {
      free: "bg-free",
      occupied: "bg-occupied",
      reserved: "bg-reserved",
      pending: "bg-pending",
      cancelled: "bg-cancelled",
      done: "bg-done",
    },
  },
});

type Tone = "free" | "occupied" | "reserved" | "pending" | "cancelled" | "done";

export const RESERVATION_TONE: Record<ReservationStatus, Tone> = {
  pendiente: "pending",
  confirmada: "free",
  sentada: "occupied",
  completada: "done",
  cancelada: "cancelled",
  no_presentada: "cancelled",
};

export const TABLE_TONE: Record<TableStatus, Tone> = {
  libre: "free",
  ocupada: "occupied",
  reservada: "reserved",
};

export function ReservationStatusBadge({
  status,
  className,
}: {
  status: ReservationStatus;
  className?: string;
}) {
  const t = RESERVATION_TONE[status];
  return (
    <span className={cn(tone({ tone: t }), className)}>
      <span className={dot({ tone: t })} />
      {RESERVATION_STATUS_LABEL[status]}
    </span>
  );
}

export function TableStatusBadge({
  status,
  className,
}: {
  status: TableStatus;
  className?: string;
}) {
  const t = TABLE_TONE[status];
  return (
    <span className={cn(tone({ tone: t }), className)}>
      <span className={dot({ tone: t })} />
      {TABLE_STATUS_LABEL[status]}
    </span>
  );
}
