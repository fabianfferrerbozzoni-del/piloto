import type { ReservationChannel, ReservationStatus, Role, TableShape, TableStatus } from "./types";

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  pendiente: "Pendiente",
  confirmada: "Confirmada",
  sentada: "En mesa",
  completada: "Completada",
  cancelada: "Cancelada",
  no_presentada: "No presentada",
};

export const CHANNEL_LABEL: Record<ReservationChannel, string> = {
  telefono: "Teléfono",
  web: "Web",
  presencial: "Presencial",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  email: "Correo",
  plataforma: "Plataforma externa",
  otro: "Otro",
};

export const TABLE_STATUS_LABEL: Record<TableStatus, string> = {
  libre: "Libre",
  ocupada: "Ocupada",
  reservada: "Reservada",
};

export const SHAPE_LABEL: Record<TableShape, string> = {
  redonda: "Redonda",
  cuadrada: "Cuadrada",
  rectangular: "Rectangular",
};

export const ROLE_LABEL: Record<Role, string> = {
  propietario: "Propietario",
  administrador: "Administrador",
  empleado: "Empleado",
};

export const WEEKDAY_LABEL = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;
