import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { roleFromDb } from "@/lib/data/supabase/mappers";
import type { Role } from "@/lib/domain/types";

export interface Membership {
  memberId: string;
  restaurantId: string;
  restaurantName: string;
  role: Role;
}

export const membershipsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["memberships", userId],
    queryFn: async (): Promise<Membership[]> => {
      const { data, error } = await supabase
        .from("restaurant_members")
        .select("id, role, restaurant_id, restaurants(name)")
        .eq("user_id", userId)
        .order("created_at");
      if (error) throw error;
      return data.map((m) => ({
        memberId: m.id,
        restaurantId: m.restaurant_id,
        restaurantName: m.restaurants?.name ?? "Restaurante",
        role: roleFromDb(m.role),
      }));
    },
  });

const ACTIVE_KEY = "piloto:active-restaurant";

/** Remembered restaurant choice; only a UI preference — access is enforced by RLS. */
export function readActiveRestaurant(): string | null {
  try {
    return localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function writeActiveRestaurant(id: string) {
  try {
    localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    // storage unavailable: the choice simply isn't remembered
  }
}

/** Same-origin path to return to after sign-in; anything else falls back to the dashboard. */
export function safeRedirect(target: unknown): string {
  if (typeof target !== "string") return "/panel";
  if (!target.startsWith("/") || target.startsWith("//") || target.startsWith("/\\"))
    return "/panel";
  if (target.startsWith("/auth") || target.startsWith("/restablecer")) return "/panel";
  return target;
}

export function authErrorMessage(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid login credentials")) return "Correo o contraseña incorrectos.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Ya existe una cuenta con ese correo.";
  if (m.includes("email not confirmed")) return "Confirma tu correo antes de entrar.";
  if (m.includes("password") && (m.includes("short") || m.includes("least") || m.includes("weak")))
    return "La contraseña es demasiado débil. Usa al menos 8 caracteres.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Demasiados intentos. Espera un momento.";
  return "No se ha podido completar. Inténtalo de nuevo.";
}
