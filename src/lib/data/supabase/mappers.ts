import { esNichoId } from "@/lib/niches";
import type { Database } from "@/integrations/supabase/types";
import { toMinutes } from "@/lib/domain/rules";
import type {
  Customer,
  DiningTable,
  OpeningDay,
  Reservation,
  ReservationChannel,
  ReservationStatus,
  Restaurant,
  Role,
  TableShape,
  Zone,
} from "@/lib/domain/types";

type Tables = Database["public"]["Tables"];
export type RestaurantRow = Tables["restaurants"]["Row"];
export type ZoneRow = Tables["zones"]["Row"];
export type TableRow = Tables["tables"]["Row"];
export type CustomerRow = Tables["customers"]["Row"];
export type ReservationRow = Tables["reservations"]["Row"];
export type OpeningHoursRow = Tables["opening_hours"]["Row"];

// ---- Enumerations ---------------------------------------------------------

const STATUS_TO_DB: Record<ReservationStatus, string> = {
  pendiente: "pending",
  confirmada: "confirmed",
  sentada: "seated",
  completada: "completed",
  cancelada: "cancelled",
  no_presentada: "no_show",
};

const STATUS_FROM_DB: Record<string, ReservationStatus> = Object.fromEntries(
  Object.entries(STATUS_TO_DB).map(([app, db]) => [db, app as ReservationStatus]),
);

export const statusToDb = (s: ReservationStatus): string => STATUS_TO_DB[s];
export const statusFromDb = (s: string): ReservationStatus => STATUS_FROM_DB[s] ?? "pendiente";

const CHANNEL_TO_DB: Record<ReservationChannel, string> = {
  telefono: "phone",
  web: "web",
  whatsapp: "whatsapp",
  presencial: "walk_in",
  email: "email",
  plataforma: "platform",
  otro: "other",
};

const CHANNEL_FROM_DB: Record<string, ReservationChannel> = {
  phone: "telefono",
  web: "web",
  whatsapp: "whatsapp",
  walk_in: "presencial",
  email: "email",
  platform: "plataforma",
  other: "otro",
  manual: "otro",
};

export const channelToDb = (c: ReservationChannel): string => CHANNEL_TO_DB[c];
export const channelFromDb = (c: string): ReservationChannel => CHANNEL_FROM_DB[c] ?? "otro";

const ROLE_TO_DB: Record<Role, string> = {
  propietario: "owner",
  administrador: "admin",
  empleado: "staff",
};

export const roleToDb = (r: Role): string => ROLE_TO_DB[r];
export const roleFromDb = (r: string): Role =>
  r === "owner" ? "propietario" : r === "admin" ? "administrador" : "empleado";

const SHAPES: readonly TableShape[] = ["redonda", "cuadrada", "rectangular"];
const shapeFromDb = (s: string): TableShape =>
  (SHAPES as readonly string[]).includes(s) ? (s as TableShape) : "cuadrada";

// ---- Time helpers ---------------------------------------------------------

const LAST_MINUTE = 23 * 60 + 59;

function fromMinutes(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** HH:mm:ss or HH:mm → HH:mm */
export const shortTime = (t: string): string => t.slice(0, 5);

/**
 * End time for a reservation. The database requires end_time > start_time on the
 * same day, so a reservation that would run past midnight ends at 23:59.
 */
export function endTimeFor(start: string, durationMin: number): string {
  return fromMinutes(Math.min(toMinutes(start) + durationMin, LAST_MINUTE));
}

export function crossesMidnight(start: string, durationMin: number): boolean {
  return toMinutes(start) + durationMin > LAST_MINUTE;
}

// ---- Rows ↔ domain --------------------------------------------------------

function nicheOf(r: RestaurantRow): Restaurant["niche"] {
  const niche = (r as RestaurantRow & { niche?: unknown }).niche;
  return esNichoId(niche) ? niche : "restaurantes";
}

export function restaurantFromRow(r: RestaurantRow): Restaurant {
  return {
    id: r.id,
    name: r.name,
    address: r.address ?? "",
    phone: r.phone ?? "",
    email: r.email ?? "",
    // La columna `niche` llega con la migración de agenda; sin ella, todo es un restaurante.
    niche: nicheOf(r),
    timezone: r.timezone,
    defaultDurationMin: r.default_duration_min,
    createdAt: r.created_at,
  };
}

export function restaurantPatchToRow(p: Partial<Omit<Restaurant, "id" | "createdAt">>) {
  const row: Tables["restaurants"]["Update"] = {};
  if (p.name !== undefined) row.name = p.name;
  if (p.address !== undefined) row.address = p.address || null;
  if (p.phone !== undefined) row.phone = p.phone || null;
  if (p.email !== undefined) row.email = p.email || null;
  // `niche` no se edita desde la app: se fija al crear el negocio.
  if (p.timezone !== undefined) row.timezone = p.timezone;
  if (p.defaultDurationMin !== undefined) row.default_duration_min = p.defaultDurationMin;
  return row;
}

export function zoneFromRow(z: ZoneRow): Zone {
  return { id: z.id, restaurantId: z.restaurant_id, name: z.name, sortOrder: z.sort_order };
}

export const zoneToRow = (z: Zone): Tables["zones"]["Insert"] => ({
  id: z.id,
  restaurant_id: z.restaurantId,
  name: z.name,
  sort_order: z.sortOrder,
});

export function tableFromRow(t: TableRow): DiningTable {
  return {
    id: t.id,
    restaurantId: t.restaurant_id,
    zoneId: t.zone_id ?? "",
    name: t.name,
    capacity: t.capacity,
    shape: shapeFromDb(t.shape),
    active: t.active,
  };
}

export const tableToRow = (t: DiningTable): Tables["tables"]["Insert"] => ({
  id: t.id,
  restaurant_id: t.restaurantId,
  zone_id: t.zoneId || null,
  name: t.name,
  capacity: t.capacity,
  shape: t.shape,
  active: t.active,
});

export function customerFromRow(c: CustomerRow): Customer {
  return {
    id: c.id,
    restaurantId: c.restaurant_id,
    name: c.name,
    phone: c.phone ?? "",
    email: c.email ?? "",
    notes: c.notes,
    createdAt: c.created_at,
  };
}

export const customerToRow = (c: Customer): Tables["customers"]["Insert"] => ({
  id: c.id,
  restaurant_id: c.restaurantId,
  name: c.name,
  phone: c.phone || null,
  email: c.email || null,
  notes: c.notes,
});

export function reservationFromRow(r: ReservationRow): Reservation {
  const start = shortTime(r.start_time);
  return {
    id: r.id,
    restaurantId: r.restaurant_id,
    customerId: r.customer_id ?? "",
    date: r.reservation_date,
    time: start,
    durationMin: Math.max(15, toMinutes(shortTime(r.end_time)) - toMinutes(start)),
    partySize: r.party_size,
    tableId: r.table_id,
    status: statusFromDb(r.status),
    channel: channelFromDb(r.source),
    notes: r.notes ?? "",
    createdAt: r.created_at,
    updatedAt: r.created_at,
  };
}

export const reservationToRow = (r: Reservation): Tables["reservations"]["Insert"] => ({
  id: r.id,
  restaurant_id: r.restaurantId,
  customer_id: r.customerId || null,
  reservation_date: r.date,
  start_time: r.time,
  end_time: endTimeFor(r.time, r.durationMin),
  party_size: r.partySize,
  table_id: r.tableId,
  status: statusToDb(r.status),
  source: channelToDb(r.channel),
  notes: r.notes || null,
});

/** One row per shift; a weekday without rows (or only closed rows) is closed. */
export function hoursFromRows(rows: readonly OpeningHoursRow[]): OpeningDay[] {
  return Array.from({ length: 7 }, (_, weekday) => {
    const shifts = rows
      .filter((r) => r.weekday === weekday && !r.closed)
      .map((r) => ({ start: shortTime(r.opens_at), end: shortTime(r.closes_at) }))
      .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    return { weekday, closed: shifts.length === 0, shifts };
  });
}

export function hoursToShiftRows(days: readonly OpeningDay[]) {
  return days.flatMap((d) =>
    d.closed
      ? []
      : d.shifts
          .filter((s) => s.start && s.end)
          .map((s) => ({ weekday: d.weekday, opens_at: s.start, closes_at: s.end })),
  );
}

// ---- Errors ---------------------------------------------------------------

interface PgLikeError {
  code?: string;
  message?: string;
}

/** Turns database errors into messages a restaurant user can act on. */
export function friendlyError(error: unknown): string {
  const e = (error ?? {}) as PgLikeError;
  switch (e.code) {
    case "23P01":
      if (e.message?.includes("appointments_no_overlap"))
        return "Esa persona ya tiene una cita en ese horario.";
      return "La mesa ya está reservada en ese horario.";
    case "23505":
      return e.message?.includes("zones_restaurant_id_name_key")
        ? "Ya existe una zona con ese nombre."
        : "Ya existe un registro igual.";
    case "42501":
      return "No tienes permiso para hacer esto.";
    case "23514":
      return "Algún dato no es válido. Revisa horas y cantidades.";
    case "P0001":
      return e.message ?? "No se ha podido completar la operación.";
    default:
      return "No se ha podido guardar. Revisa tu conexión e inténtalo de nuevo.";
  }
}
