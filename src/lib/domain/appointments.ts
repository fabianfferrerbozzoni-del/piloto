import { toMinutes } from "@/lib/domain/rules";
import type { Appointment } from "@/lib/domain/types";

const INACTIVE: ReadonlySet<Appointment["status"]> = new Set(["cancelada", "no_presentada"]);

export const isActiveAppointment = (a: Pick<Appointment, "status">): boolean =>
  !INACTIVE.has(a.status);

/** Another active appointment of the same professional that overlaps the candidate, if any. */
export function findProfessionalConflict(
  candidate: Pick<Appointment, "id" | "professionalId" | "date" | "time" | "durationMin">,
  appointments: readonly Appointment[],
): Appointment | null {
  if (!candidate.professionalId) return null;
  const start = toMinutes(candidate.time);
  const end = start + candidate.durationMin;
  return (
    appointments.find(
      (a) =>
        a.id !== candidate.id &&
        a.professionalId === candidate.professionalId &&
        a.date === candidate.date &&
        isActiveAppointment(a) &&
        toMinutes(a.time) < end &&
        start < toMinutes(a.time) + a.durationMin,
    ) ?? null
  );
}

export function byAppointmentTime(a: Appointment, b: Appointment): number {
  return a.date === b.date ? toMinutes(a.time) - toMinutes(b.time) : a.date.localeCompare(b.date);
}

export function formatPrice(cents: number | null): string {
  if (cents === null) return "";
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(cents / 100);
}
