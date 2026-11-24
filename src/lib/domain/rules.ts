import type {
  DiningTable,
  Reservation,
  ReservationStatus,
  Role,
  TableStatus,
} from "./types";

/** Reservations that still hold a table (not cancelled, finished or no-show). */
export const ACTIVE_STATUSES: readonly ReservationStatus[] = ["pendiente", "confirmada", "sentada"];

export function isActive(r: Pick<Reservation, "status">): boolean {
  return ACTIVE_STATUSES.includes(r.status);
}

export function toMinutes(time: string): number {
  const [h = "0", m = "0"] = time.split(":");
  return Number(h) * 60 + Number(m);
}

/**
 * A table is "ocupada" when a party is seated at it today, "reservada" when it has a
 * pending or confirmed reservation today, and "libre" otherwise.
 */
export function getTableStatus(
  tableId: string,
  reservations: readonly Reservation[],
  today: string,
): TableStatus {
  const todays = reservations.filter((r) => r.tableId === tableId && r.date === today);
  if (todays.some((r) => r.status === "sentada")) return "ocupada";
  if (todays.some((r) => r.status === "pendiente" || r.status === "confirmada")) return "reservada";
  return "libre";
}

/** Two active reservations on the same table and date overlap if their seat times intersect. */
export function findTableConflict(
  candidate: Pick<Reservation, "id" | "tableId" | "date" | "time" | "durationMin">,
  reservations: readonly Reservation[],
): Reservation | null {
  if (!candidate.tableId) return null;
  const start = toMinutes(candidate.time);
  const end = start + candidate.durationMin;
  return (
    reservations.find((r) => {
      if (r.id === candidate.id || r.tableId !== candidate.tableId || r.date !== candidate.date)
        return false;
      if (!isActive(r)) return false;
      const rStart = toMinutes(r.time);
      const rEnd = rStart + r.durationMin;
      return start < rEnd && rStart < end;
    }) ?? null
  );
}

export function tableFits(table: Pick<DiningTable, "capacity">, partySize: number): boolean {
  return table.capacity >= partySize;
}

export type Permission =
  | "reservas.gestionar"
  | "mesas.estado"
  | "clientes.gestionar"
  | "configuracion.restaurante"
  | "configuracion.mesas"
  | "equipo.gestionar"
  | "equipo.propietarios";

export const PERMISSION_LABEL: Record<Permission, string> = {
  "reservas.gestionar": "Crear, modificar y cancelar reservas",
  "mesas.estado": "Cambiar el estado de las mesas",
  "clientes.gestionar": "Ver y editar fichas de clientes",
  "configuracion.restaurante": "Editar datos y horarios del restaurante",
  "configuracion.mesas": "Gestionar zonas y mesas",
  "equipo.gestionar": "Invitar y gestionar empleados",
  "equipo.propietarios": "Gestionar propietarios y administradores",
};

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  propietario: [
    "reservas.gestionar",
    "mesas.estado",
    "clientes.gestionar",
    "configuracion.restaurante",
    "configuracion.mesas",
    "equipo.gestionar",
    "equipo.propietarios",
  ],
  administrador: [
    "reservas.gestionar",
    "mesas.estado",
    "clientes.gestionar",
    "configuracion.restaurante",
    "configuracion.mesas",
    "equipo.gestionar",
  ],
  empleado: ["reservas.gestionar", "mesas.estado", "clientes.gestionar"],
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, "");
}
