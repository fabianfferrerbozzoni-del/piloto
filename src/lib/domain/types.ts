/**
 * PILOTO domain model. Every tenant-owned entity carries `restaurantId`, which maps
 * to the `restaurant_id` column used by row-level security in the backend schema
 * (see docs/supabase/schema.sql).
 */

export type Role = "propietario" | "administrador" | "empleado";

export type ReservationStatus =
  | "pendiente"
  | "confirmada"
  | "sentada"
  | "completada"
  | "cancelada"
  | "no_presentada";

export type ReservationChannel =
  | "telefono"
  | "web"
  | "presencial"
  | "whatsapp"
  | "email"
  | "plataforma";

export type TableShape = "redonda" | "cuadrada" | "rectangular";

export type TableStatus = "libre" | "ocupada" | "reservada";

export interface Restaurant {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  website: string;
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

export interface Employee {
  id: string;
  restaurantId: string;
  name: string;
  email: string;
  role: Role;
  status: "invitado" | "activo";
  createdAt: string;
}

export interface WorkspaceData {
  restaurant: Restaurant;
  zones: Zone[];
  tables: DiningTable[];
  customers: Customer[];
  reservations: Reservation[];
  hours: OpeningDay[];
  employees: Employee[];
}
