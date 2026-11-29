import { CalendarDays, LayoutDashboard, Settings, Users, Armchair } from "lucide-react";

import { canAccessSettings } from "@/lib/domain/rules";
import type { Role } from "@/lib/domain/types";

export const NAV_ITEMS = [
  { to: "/panel", label: "Panel", icon: LayoutDashboard, exact: true },
  { to: "/reservas", label: "Reservas", icon: CalendarDays, exact: false },
  { to: "/mesas", label: "Plano de mesas", short: "Mesas", icon: Armchair, exact: false },
  { to: "/clientes", label: "Clientes", icon: Users, exact: false },
  { to: "/configuracion", label: "Configuración", short: "Ajustes", icon: Settings, exact: false },
] as const;

/** Navigation entries the role may use; employees do not see Configuración. */
export function navItemsFor(role: Role) {
  return NAV_ITEMS.filter((item) => item.to !== "/configuracion" || canAccessSettings(role));
}
