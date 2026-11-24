import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { toISODate } from "@/lib/domain/dates";
import { normalizePhone } from "@/lib/domain/rules";
import type {
  Customer,
  DiningTable,
  Employee,
  OpeningDay,
  Reservation,
  Restaurant,
  WorkspaceData,
  Zone,
} from "@/lib/domain/types";

import { createLocalRepository } from "./local-repository";
import { newId, type PilotoRepository } from "./repository";

interface PilotoContextValue {
  ready: boolean;
  /** Local date (yyyy-MM-dd); empty until hydrated on the client. */
  today: string;
  data: WorkspaceData | null;
  actions: ReturnType<typeof buildActions>;
}

const PilotoContext = createContext<PilotoContextValue | null>(null);

type SetData = (fn: (d: WorkspaceData) => WorkspaceData) => void;

function replaceIn<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [...list, item];
  const next = list.slice();
  next[idx] = item;
  return next;
}

function buildActions(repo: PilotoRepository, set: SetData, get: () => WorkspaceData | null) {
  const stamp = () => new Date().toISOString();
  const rid = () => get()?.restaurant.id ?? "";

  return {
    async updateRestaurant(patch: Partial<Omit<Restaurant, "id" | "createdAt">>) {
      const restaurant = await repo.updateRestaurant(patch);
      set((d) => ({ ...d, restaurant }));
    },
    async saveHours(hours: OpeningDay[]) {
      await repo.saveHours(hours);
      set((d) => ({ ...d, hours }));
    },
    async saveZone(input: Partial<Zone> & Pick<Zone, "name">) {
      const zones = get()?.zones ?? [];
      const zone: Zone = {
        id: input.id ?? newId(),
        restaurantId: rid(),
        name: input.name,
        sortOrder: input.sortOrder ?? zones.length,
      };
      await repo.saveZone(zone);
      set((d) => ({ ...d, zones: replaceIn(d.zones, zone) }));
      return zone;
    },
    async deleteZone(id: string) {
      await repo.deleteZone(id);
      set((d) => {
        const removed = new Set(d.tables.filter((t) => t.zoneId === id).map((t) => t.id));
        return {
          ...d,
          zones: d.zones.filter((z) => z.id !== id),
          tables: d.tables.filter((t) => t.zoneId !== id),
          reservations: d.reservations.map((r) =>
            r.tableId && removed.has(r.tableId) ? { ...r, tableId: null } : r,
          ),
        };
      });
    },
    async saveTable(input: Omit<DiningTable, "id" | "restaurantId"> & { id?: string }) {
      const table: DiningTable = { ...input, id: input.id ?? newId(), restaurantId: rid() };
      await repo.saveTable(table);
      set((d) => ({ ...d, tables: replaceIn(d.tables, table) }));
      return table;
    },
    async deleteTable(id: string) {
      await repo.deleteTable(id);
      set((d) => ({
        ...d,
        tables: d.tables.filter((t) => t.id !== id),
        reservations: d.reservations.map((r) => (r.tableId === id ? { ...r, tableId: null } : r)),
      }));
    },
    async saveCustomer(input: Omit<Customer, "id" | "restaurantId" | "createdAt"> & { id?: string }) {
      const existing = input.id ? get()?.customers.find((c) => c.id === input.id) : undefined;
      const customer: Customer = {
        ...input,
        id: input.id ?? newId(),
        restaurantId: rid(),
        createdAt: existing?.createdAt ?? stamp(),
      };
      await repo.saveCustomer(customer);
      set((d) => ({ ...d, customers: replaceIn(d.customers, customer) }));
      return customer;
    },
    async deleteCustomer(id: string) {
      await repo.deleteCustomer(id);
      set((d) => ({
        ...d,
        customers: d.customers.filter((c) => c.id !== id),
        reservations: d.reservations.filter((r) => r.customerId !== id),
      }));
    },
    /** Finds a customer by phone, or creates one, and returns its id. */
    async resolveCustomer(name: string, phone: string, email = "") {
      const phoneKey = normalizePhone(phone);
      const match = phoneKey
        ? get()?.customers.find((c) => normalizePhone(c.phone) === phoneKey)
        : undefined;
      if (match) {
        if (name && match.name !== name) {
          await this.saveCustomer({ ...match, name });
        }
        return match.id;
      }
      const c = await this.saveCustomer({ name, phone, email, notes: "" });
      return c.id;
    },
    async saveReservation(
      input: Omit<Reservation, "id" | "restaurantId" | "createdAt" | "updatedAt"> & { id?: string },
    ) {
      const existing = input.id ? get()?.reservations.find((r) => r.id === input.id) : undefined;
      const reservation: Reservation = {
        ...input,
        id: input.id ?? newId(),
        restaurantId: rid(),
        createdAt: existing?.createdAt ?? stamp(),
        updatedAt: stamp(),
      };
      await repo.saveReservation(reservation);
      set((d) => ({ ...d, reservations: replaceIn(d.reservations, reservation) }));
      return reservation;
    },
    async setReservationStatus(id: string, status: Reservation["status"]) {
      const r = get()?.reservations.find((x) => x.id === id);
      if (!r) return;
      const next = { ...r, status, updatedAt: stamp() };
      await repo.saveReservation(next);
      set((d) => ({ ...d, reservations: replaceIn(d.reservations, next) }));
    },
    async deleteReservation(id: string) {
      await repo.deleteReservation(id);
      set((d) => ({ ...d, reservations: d.reservations.filter((r) => r.id !== id) }));
    },
    async saveEmployee(input: Omit<Employee, "id" | "restaurantId" | "createdAt"> & { id?: string }) {
      const existing = input.id ? get()?.employees.find((e) => e.id === input.id) : undefined;
      const employee: Employee = {
        ...input,
        id: input.id ?? newId(),
        restaurantId: rid(),
        createdAt: existing?.createdAt ?? stamp(),
      };
      await repo.saveEmployee(employee);
      set((d) => ({ ...d, employees: replaceIn(d.employees, employee) }));
      return employee;
    },
    async deleteEmployee(id: string) {
      await repo.deleteEmployee(id);
      set((d) => ({ ...d, employees: d.employees.filter((e) => e.id !== id) }));
    },
  };
}

export function PilotoProvider({
  children,
  repository,
}: {
  children: ReactNode;
  repository?: PilotoRepository;
}) {
  const [repo, setRepo] = useState<PilotoRepository | null>(repository ?? null);
  const [data, setDataState] = useState<WorkspaceData | null>(null);
  const [today, setToday] = useState("");
  const dataRef = useRef<WorkspaceData | null>(null);

  // Browser storage only exists after hydration, so the workspace loads in an effect.
  useEffect(() => {
    const r = repository ?? createLocalRepository();
    setRepo(r);
    let cancelled = false;
    r.load().then((d) => {
      if (cancelled) return;
      dataRef.current = d;
      setDataState(d);
    });
    setToday(toISODate(new Date()));
    const timer = setInterval(() => setToday(toISODate(new Date())), 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [repository]);

  const get = useCallback(() => dataRef.current, []);
  const set = useCallback<SetData>((fn) => {
    if (!dataRef.current) return;
    dataRef.current = fn(dataRef.current);
    setDataState(dataRef.current);
  }, []);

  const actions = useMemo(
    () => buildActions(repo ?? createNoopRepository(), set, get),
    [repo, set, get],
  );

  const value = useMemo<PilotoContextValue>(
    () => ({ ready: data !== null && today !== "", today, data, actions }),
    [data, today, actions],
  );

  return <PilotoContext.Provider value={value}>{children}</PilotoContext.Provider>;
}

function createNoopRepository(): PilotoRepository {
  const fail = async (): Promise<never> => {
    throw new Error("El espacio de trabajo aún no se ha cargado");
  };
  return {
    load: fail,
    updateRestaurant: fail,
    saveHours: fail,
    saveZone: fail,
    deleteZone: fail,
    saveTable: fail,
    deleteTable: fail,
    saveCustomer: fail,
    deleteCustomer: fail,
    saveReservation: fail,
    deleteReservation: fail,
    saveEmployee: fail,
    deleteEmployee: fail,
  };
}

export function usePiloto() {
  const ctx = useContext(PilotoContext);
  if (!ctx) throw new Error("usePiloto must be used inside <PilotoProvider>");
  return ctx;
}

/** Non-null workspace data; only call inside a <WorkspaceGate>. */
export function useWorkspace() {
  const { data, today, actions } = usePiloto();
  if (!data) throw new Error("useWorkspace called before the workspace loaded");
  return { ...data, today, actions };
}
