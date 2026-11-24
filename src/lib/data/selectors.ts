import { toMinutes } from "@/lib/domain/rules";
import type { Customer, DiningTable, Reservation, Zone } from "@/lib/domain/types";

export function byTime(a: Reservation, b: Reservation) {
  return a.date === b.date ? toMinutes(a.time) - toMinutes(b.time) : a.date.localeCompare(b.date);
}

export function indexById<T extends { id: string }>(list: readonly T[]): Map<string, T> {
  return new Map(list.map((x) => [x.id, x]));
}

export function tableLabel(
  tableId: string | null,
  tables: Map<string, DiningTable>,
  zones: Map<string, Zone>,
): string {
  if (!tableId) return "Sin mesa";
  const t = tables.get(tableId);
  if (!t) return "Sin mesa";
  const z = zones.get(t.zoneId);
  return z ? `${t.name} · ${z.name}` : t.name;
}

export function customerName(id: string, customers: Map<string, Customer>): string {
  return customers.get(id)?.name ?? "Cliente";
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "·"
  );
}
