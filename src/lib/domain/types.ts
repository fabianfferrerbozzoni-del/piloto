/**
 * PILOTO domain model (Spanish values). Every tenant-owned entity carries `restaurantId`,
 * which maps to the `restaurant_id` column filtered by row-level security in Supabase.
 * Conversion to database rows lives in src/lib/data/supabase/mappers.ts.
 */

export type Role = "propietario" | "administrador" | "empleado";

export type ReservationStatus =
  "pendiente" | "confirmada" | "sentada" | "completada" | "cancelada" | "no_presentada";

/**
 * Where a reservation came from. Matches the values the production `reservations.source`
 * check accepts: manual, phone, whatsapp and telegram. "telefono" (phone) is also the
 * channel the n8n phone assistant will use.
 */
export type ReservationChannel = "telefono" | "whatsapp" | "telegram" | "manual";

export type TableShape = "redonda" | "cuadrada" | "rectangular";

export type TableStatus = "libre" | "ocupada" | "reservada";

export interface Restaurant {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  /** IANA time zone used to compute "today", e.g. Europe/Madrid. */
  timezone: string;
  /** Default seat time in minutes, used to detect table overlaps. */
  defaultDurationMin: number;
  createdAt: string;
}

export interface Zone {
  id: string;
  restaurantId: string;
  name: string;
  sortOrder: number;
}

export interface DiningTable {
  id: string;
  restaurantId: string;
  /** Empty string when the table has no zone. */
  zoneId: string;
  name: string;
  capacity: number;
  shape: TableShape;
  active: boolean;
}

export interface Customer {
  id: string;
  restaurantId: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  createdAt: string;
}

export interface Reservation {
  id: string;
  restaurantId: string;
  /** Empty string when the customer was deleted. */
  customerId: string;
  /** yyyy-MM-dd */
  date: string;
  /** HH:mm */
  time: string;
  durationMin: number;
  partySize: number;
  tableId: string | null;
  status: ReservationStatus;
  channel: ReservationChannel;
  /**
   * Raw `source` value as stored in the database (e.g. "telegram", "manual"). Kept so that
   * saving a reservation without changing its channel never rewrites its origin.
   */
  source?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Shift {
  start: string;
  end: string;
}

export interface OpeningDay {
  /** 0 = lunes … 6 = domingo */
  weekday: number;
  closed: boolean;
  shifts: Shift[];
}

/** A member of the restaurant team (row in restaurant_members + auth email). */
export interface TeamMember {
  id: string;
  userId: string;
  email: string;
  role: Role;
  createdAt: string;
  lastSignInAt: string | null;
}

export interface WorkspaceData {
  restaurant: Restaurant;
  zones: Zone[];
  tables: DiningTable[];
  customers: Customer[];
  reservations: Reservation[];
  hours: OpeningDay[];
  team: TeamMember[];
}
