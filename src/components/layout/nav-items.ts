import { CalendarDays, LayoutDashboard, Settings, Users, Armchair } from "lucide-react";

export const NAV_ITEMS = [
  { to: "/panel", label: "Panel", icon: LayoutDashboard, exact: true },
  { to: "/reservas", label: "Reservas", icon: CalendarDays, exact: false },
  { to: "/mesas", label: "Plano de mesas", short: "Mesas", icon: Armchair, exact: false },
  { to: "/clientes", label: "Clientes", icon: Users, exact: false },
  { to: "/configuracion", label: "Configuración", short: "Ajustes", icon: Settings, exact: false },
] as const;
