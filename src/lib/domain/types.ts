/**
 * PILOTO domain model (Spanish values). Every tenant-owned entity carries `restaurantId`,
 * which maps to the `restaurant_id` column filtered by row-level security in Supabase.
 * Conversion to database rows lives in src/lib/data/supabase/mappers.ts.
 */

import type { NichoId } from "@/lib/niches";

export type Role = "propietario" | "administrador" | "empleado";

export type ReservationStatus =
  "pendiente" | "confirmada" | "sentada" | "completada" | "cancelada" | "no_presentada";

export type ReservationChannel =
  "telefono" | "web" | "presencial" | "whatsapp" | "email" | "plataforma" | "otro";

export type TableShape = "redonda" | "cuadrada" | "rectangular";

export type TableStatus = "libre" | "ocupada" | "reservada";

export interface Restaurant {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  /** Tipo de negocio: restaurantes usa reservas y mesas; el resto usa agenda de citas. */
  niche: NichoId;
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
  notes: string;
  createdAt: string;
  updatedAt: string;
}

/** Qué ofrece un negocio de agenda (corte, manicura, revisión…). */
export interface Service {
  id: string;
  restaurantId: string;
  name: string;
  durationMin: number;
  /** Precio en céntimos; null si no se muestra precio. */
  priceCents: number | null;
  active: boolean;
  sortOrder: number;
}

/** Quién atiende las citas (peluquera, fisio, mecánico…). */
export interface Professional {
  id: string;
  restaurantId: string;
  name: string;
  active: boolean;
  sortOrder: number;
}

/** Cita de una agenda: cliente + servicio + profesional + hora. Mismos estados que una reserva. */
export type AppointmentStatus = Exclude<ReservationStatus, "sentada">;

export interface Appointment {
  id: string;
  restaurantId: string;
  /** Empty string when the customer was deleted. */
  customerId: string;
  /** Empty string when the service was deleted or not chosen. */
  serviceId: string;
  /** Empty string when nobody is assigned. */
  professionalId: string;
  /** yyyy-MM-dd */
  date: string;
  /** HH:mm */
  time: string;
  durationMin: number;
  status: AppointmentStatus;
  channel: ReservationChannel;
  notes: string;
  createdAt: string;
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
  /** Solo se cargan en negocios de agenda (estética y otros); vacíos en restaurantes. */
  services: Service[];
  professionals: Professional[];
  appointments: Appointment[];
  hours: OpeningDay[];
  team: TeamMember[];
}
