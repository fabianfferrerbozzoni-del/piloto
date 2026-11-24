import type { OpeningDay, Restaurant, WorkspaceData } from "@/lib/domain/types";

import { newId, type PilotoRepository } from "./repository";

const ACTIVE_KEY = "piloto:v1:active-restaurant";
const workspaceKey = (id: string) => `piloto:v1:workspace:${id}`;

function emptyHours(): OpeningDay[] {
  return Array.from({ length: 7 }, (_, weekday) => ({ weekday, closed: true, shifts: [] }));
}

function emptyWorkspace(): WorkspaceData {
  const restaurant: Restaurant = {
    id: newId(),
    name: "",
    address: "",
    city: "",
    phone: "",
    email: "",
    website: "",
    defaultDurationMin: 90,
    createdAt: new Date().toISOString(),
  };
  return {
    restaurant,
    zones: [],
    tables: [],
    customers: [],
    reservations: [],
    hours: emptyHours(),
    employees: [],
  };
}

type Collection = "zones" | "tables" | "customers" | "reservations" | "employees";

/** Browser-storage implementation, one isolated key per restaurant workspace. */
export function createLocalRepository(): PilotoRepository {
  let data: WorkspaceData | null = null;

  const persist = () => {
    if (!data) return;
    localStorage.setItem(workspaceKey(data.restaurant.id), JSON.stringify(data));
  };

  const ws = (): WorkspaceData => {
    if (!data) throw new Error("Workspace not loaded");
    return data;
  };

  function upsert<K extends Collection>(key: K, item: WorkspaceData[K][number]) {
    const list = ws()[key] as Array<{ id: string }>;
    const idx = list.findIndex((x) => x.id === item.id);
    if (idx >= 0) list[idx] = item;
    else list.push(item);
    persist();
    return item;
  }

  function remove(key: Collection, id: string) {
    const w = ws();
    (w[key] as Array<{ id: string }>) = (w[key] as Array<{ id: string }>).filter(
      (x) => x.id !== id,
    );
    persist();
  }

  return {
    async load() {
      const activeId = localStorage.getItem(ACTIVE_KEY);
      const raw = activeId ? localStorage.getItem(workspaceKey(activeId)) : null;
      if (raw) {
        data = { ...emptyWorkspace(), ...(JSON.parse(raw) as WorkspaceData) };
      } else {
        data = emptyWorkspace();
        localStorage.setItem(ACTIVE_KEY, data.restaurant.id);
        persist();
      }
      return structuredClone(data);
    },
    async updateRestaurant(patch) {
      const w = ws();
      w.restaurant = { ...w.restaurant, ...patch };
      persist();
      return w.restaurant;
    },
    async saveHours(hours) {
      ws().hours = hours;
      persist();
      return hours;
    },
    async saveZone(zone) {
      return upsert("zones", zone);
    },
    async deleteZone(id) {
      const w = ws();
      w.tables = w.tables.filter((t) => t.zoneId !== id);
      remove("zones", id);
    },
    async saveTable(table) {
      return upsert("tables", table);
    },
    async deleteTable(id) {
      const w = ws();
      w.reservations = w.reservations.map((r) => (r.tableId === id ? { ...r, tableId: null } : r));
      remove("tables", id);
    },
    async saveCustomer(customer) {
      return upsert("customers", customer);
    },
    async deleteCustomer(id) {
      const w = ws();
      w.reservations = w.reservations.filter((r) => r.customerId !== id);
      remove("customers", id);
    },
    async saveReservation(reservation) {
      return upsert("reservations", reservation);
    },
    async deleteReservation(id) {
      remove("reservations", id);
    },
    async saveEmployee(employee) {
      return upsert("employees", employee);
    },
    async deleteEmployee(id) {
      remove("employees", id);
    },
  };
}
