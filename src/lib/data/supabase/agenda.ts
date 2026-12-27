import type { SupabaseClient } from "@supabase/supabase-js";

import { toMinutes } from "@/lib/domain/rules";
import type {
  Appointment,
  AppointmentStatus,
  Professional,
  ReservationStatus,
  Service,
} from "@/lib/domain/types";

import {
  channelFromDb,
  channelToDb,
  endTimeFor,
  shortTime,
  statusFromDb,
  statusToDb,
} from "./mappers";

/**
 * Agenda tables (services, professionals, appointments) come from the draft migration
 * supabase/migrations/drafts/20261227120000_piloto_agenda_nichos.sql and are not in the
 * generated Supabase types yet, so rows are typed here and the client is used untyped.
 */
export type AgendaClient = SupabaseClient;

export interface ServiceRow {
  id: string;
  restaurant_id: string;
  name: string;
  duration_min: number;
  price_cents: number | null;
  active: boolean;
  sort_order: number;
}
export interface ProfessionalRow {
  id: string;
  restaurant_id: string;
  name: string;
  active: boolean;
  sort_order: number;
}
export interface AppointmentRow {
  id: string;
  restaurant_id: string;
  customer_id: string | null;
  service_id: string | null;
  professional_id: string | null;
  appointment_date: string;
  start_time: string;
  end_time: string;
  status: string;
  source: string;
  notes: string | null;
  created_at: string;
}

export const serviceFromRow = (r: ServiceRow): Service => ({
  id: r.id,
  restaurantId: r.restaurant_id,
  name: r.name,
  durationMin: r.duration_min,
  priceCents: r.price_cents,
  active: r.active,
  sortOrder: r.sort_order,
});

export const serviceToRow = (s: Service): ServiceRow => ({
  id: s.id,
  restaurant_id: s.restaurantId,
  name: s.name,
  duration_min: s.durationMin,
  price_cents: s.priceCents,
  active: s.active,
  sort_order: s.sortOrder,
});

export const professionalFromRow = (r: ProfessionalRow): Professional => ({
  id: r.id,
  restaurantId: r.restaurant_id,
  name: r.name,
  active: r.active,
  sortOrder: r.sort_order,
});

export const professionalToRow = (p: Professional): ProfessionalRow => ({
  id: p.id,
  restaurant_id: p.restaurantId,
  name: p.name,
  active: p.active,
  sort_order: p.sortOrder,
});

export function appointmentFromRow(r: AppointmentRow): Appointment {
  const start = shortTime(r.start_time);
  const status = statusFromDb(r.status);
  return {
    id: r.id,
    restaurantId: r.restaurant_id,
    customerId: r.customer_id ?? "",
    serviceId: r.service_id ?? "",
    professionalId: r.professional_id ?? "",
    date: r.appointment_date,
    time: start,
    durationMin: Math.max(5, toMinutes(shortTime(r.end_time)) - toMinutes(start)),
    status: (status === "sentada" ? "confirmada" : status) as AppointmentStatus,
    channel: channelFromDb(r.source),
    notes: r.notes ?? "",
    createdAt: r.created_at,
  };
}

export const appointmentToRow = (a: Appointment): Omit<AppointmentRow, "created_at"> => ({
  id: a.id,
  restaurant_id: a.restaurantId,
  customer_id: a.customerId || null,
  service_id: a.serviceId || null,
  professional_id: a.professionalId || null,
  appointment_date: a.date,
  start_time: a.time,
  end_time: endTimeFor(a.time, a.durationMin),
  status: statusToDb(a.status as ReservationStatus),
  source: channelToDb(a.channel),
  notes: a.notes || null,
});
