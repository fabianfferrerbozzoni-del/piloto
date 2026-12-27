import {
  Armchair,
  CalendarClock,
  CalendarDays,
  LayoutDashboard,
  Scissors,
  Settings,
  Users,
} from "lucide-react";

import { usaAgenda, type NichoId } from "@/lib/niches";

const RESTAURANTE = [
  { to: "/panel", label: "Panel", icon: LayoutDashboard, exact: true },
  { to: "/reservas", label: "Reservas", icon: CalendarDays, exact: false },
  { to: "/mesas", label: "Plano de mesas", short: "Mesas", icon: Armchair, exact: false },
  { to: "/clientes", label: "Clientes", icon: Users, exact: false },
  { to: "/configuracion", label: "Configuración", short: "Ajustes", icon: Settings, exact: false },
] as const;

const AGENDA = [
  { to: "/panel", label: "Panel", icon: LayoutDashboard, exact: true },
  { to: "/agenda", label: "Agenda", icon: CalendarClock, exact: false },
  {
    to: "/servicios",
    label: "Servicios y equipo",
    short: "Servicios",
    icon: Scissors,
    exact: false,
  },
  { to: "/clientes", label: "Clientes", icon: Users, exact: false },
  { to: "/configuracion", label: "Configuración", short: "Ajustes", icon: Settings, exact: false },
] as const;

export type NavItem = (typeof RESTAURANTE)[number] | (typeof AGENDA)[number];

export function navItemsFor(niche: NichoId): readonly NavItem[] {
  return usaAgenda(niche) ? AGENDA : RESTAURANTE;
}

/** Restaurant navigation (kept for callers that don't know the niche). */
export const NAV_ITEMS = RESTAURANTE;
