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
import { toast } from "sonner";

import { todayIn } from "@/lib/domain/dates";
import { can, normalizePhone, type Permission } from "@/lib/domain/rules";
import type {
  Appointment,
  Customer,
  DiningTable,
  OpeningDay,
  Professional,
  Reservation,
  Restaurant,
  Role,
  Service,
  WorkspaceData,
  Zone,
} from "@/lib/domain/types";

import { newId, type PilotoRepository } from "./repository";
import { friendlyError } from "./supabase/mappers";

/** Error already shown to the user; callers may ignore it. */
export class HandledError extends Error {
  readonly handled = true;
}

interface PilotoContextValue {
  ready: boolean;
  loadError: string | null;
  reload: () => void;
  /** Local date (yyyy-MM-dd) in the restaurant's time zone; empty until loaded. */
  today: string;
  role: Role;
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

/** Runs a write; on failure shows a friendly toast and rejects with HandledError. */
async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HandledError) throw e;
    const message = friendlyError(e);
    toast.error(message);
    throw new HandledError(message);
  }
}

function buildActions(repo: PilotoRepository, set: SetData, get: () => WorkspaceData | null) {
  const stamp = () => new Date().toISOString();
  const rid = () => get()?.restaurant.id ?? "";

  const actions = {
    updateRestaurant: (patch: Partial<Omit<Restaurant, "id" | "createdAt">>) =>
      guarded(async () => {
        const restaurant = await repo.updateRestaurant(patch);
        set((d) => ({ ...d, restaurant }));
      }),
    saveHours: (hours: OpeningDay[]) =>
      guarded(async () => {
        await repo.saveHours(hours);
        set((d) => ({ ...d, hours }));
      }),
    saveZone: (input: Partial<Zone> & Pick<Zone, "name">) =>
      guarded(async () => {
        const zones = get()?.zones ?? [];
        const zone = await repo.saveZone({
          id: input.id ?? newId(),
          restaurantId: rid(),
          name: input.name,
          sortOrder: input.sortOrder ?? zones.length,
        });
        set((d) => ({ ...d, zones: replaceIn(d.zones, zone) }));
        return zone;
      }),
    deleteZone: (id: string) =>
      guarded(async () => {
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
      }),
    saveTable: (input: Omit<DiningTable, "id" | "restaurantId"> & { id?: string }) =>
      guarded(async () => {
        const table = await repo.saveTable({
          ...input,
          id: input.id ?? newId(),
          restaurantId: rid(),
        });
        set((d) => ({ ...d, tables: replaceIn(d.tables, table) }));
        return table;
      }),
    deleteTable: (id: string) =>
      guarded(async () => {
        await repo.deleteTable(id);
        set((d) => ({
          ...d,
          tables: d.tables.filter((t) => t.id !== id),
          reservations: d.reservations.map((r) => (r.tableId === id ? { ...r, tableId: null } : r)),
        }));
      }),
    saveCustomer: (input: Omit<Customer, "id" | "restaurantId" | "createdAt"> & { id?: string }) =>
      guarded(async () => {
        const existing = input.id ? get()?.customers.find((c) => c.id === input.id) : undefined;
        const customer = await repo.saveCustomer({
          ...input,
          id: input.id ?? newId(),
          restaurantId: rid(),
          createdAt: existing?.createdAt ?? stamp(),
        });
        set((d) => ({ ...d, customers: replaceIn(d.customers, customer) }));
        return customer;
      }),
    deleteCustomer: (id: string) =>
      guarded(async () => {
        await repo.deleteCustomer(id);
        // The database keeps the reservations and clears their customer.
        set((d) => ({
          ...d,
          customers: d.customers.filter((c) => c.id !== id),
          reservations: d.reservations.map((r) =>
            r.customerId === id ? { ...r, customerId: "" } : r,
          ),
          appointments: d.appointments.map((a) =>
            a.customerId === id ? { ...a, customerId: "" } : a,
          ),
        }));
      }),
    /** Finds a customer by phone, or creates one, and returns its id. */
    resolveCustomer: async (name: string, phone: string, email = "") => {
      const phoneKey = normalizePhone(phone);
      const match = phoneKey
        ? get()?.customers.find((c) => normalizePhone(c.phone) === phoneKey)
        : undefined;
      if (match) {
        if (name && match.name !== name) await actions.saveCustomer({ ...match, name });
        return match.id;
      }
      const c = await actions.saveCustomer({ name, phone, email, notes: "" });
      return c.id;
    },
    saveReservation: (
      input: Omit<Reservation, "id" | "restaurantId" | "createdAt" | "updatedAt"> & { id?: string },
    ) =>
      guarded(async () => {
        const existing = input.id ? get()?.reservations.find((r) => r.id === input.id) : undefined;
        const reservation = await repo.saveReservation({
          ...input,
          id: input.id ?? newId(),
          restaurantId: rid(),
          createdAt: existing?.createdAt ?? stamp(),
          updatedAt: stamp(),
        });
        set((d) => ({ ...d, reservations: replaceIn(d.reservations, reservation) }));
        return reservation;
      }),
    setReservationStatus: (id: string, status: Reservation["status"]) =>
      guarded(async () => {
        const r = get()?.reservations.find((x) => x.id === id);
        if (!r) return;
        const next = await repo.saveReservation({ ...r, status, updatedAt: stamp() });
        set((d) => ({ ...d, reservations: replaceIn(d.reservations, next) }));
      }),
    deleteReservation: (id: string) =>
      guarded(async () => {
        await repo.deleteReservation(id);
        set((d) => ({ ...d, reservations: d.reservations.filter((r) => r.id !== id) }));
      }),
    saveService: (input: Omit<Service, "id" | "restaurantId" | "sortOrder"> & { id?: string }) =>
      guarded(async () => {
        const existing = input.id ? get()?.services.find((x) => x.id === input.id) : undefined;
        const service = await repo.saveService({
          ...input,
          id: input.id ?? newId(),
          restaurantId: rid(),
          sortOrder: existing?.sortOrder ?? get()?.services.length ?? 0,
        });
        set((d) => ({ ...d, services: replaceIn(d.services, service) }));
        return service;
      }),
    deleteService: (id: string) =>
      guarded(async () => {
        await repo.deleteService(id);
        set((d) => ({
          ...d,
          services: d.services.filter((x) => x.id !== id),
          appointments: d.appointments.map((a) =>
            a.serviceId === id ? { ...a, serviceId: "" } : a,
          ),
        }));
      }),
    saveProfessional: (
      input: Omit<Professional, "id" | "restaurantId" | "sortOrder"> & { id?: string },
    ) =>
      guarded(async () => {
        const existing = input.id ? get()?.professionals.find((x) => x.id === input.id) : undefined;
        const professional = await repo.saveProfessional({
          ...input,
          id: input.id ?? newId(),
          restaurantId: rid(),
          sortOrder: existing?.sortOrder ?? get()?.professionals.length ?? 0,
        });
        set((d) => ({ ...d, professionals: replaceIn(d.professionals, professional) }));
        return professional;
      }),
    deleteProfessional: (id: string) =>
      guarded(async () => {
        await repo.deleteProfessional(id);
        set((d) => ({
          ...d,
          professionals: d.professionals.filter((x) => x.id !== id),
          appointments: d.appointments.map((a) =>
            a.professionalId === id ? { ...a, professionalId: "" } : a,
          ),
        }));
      }),
    saveAppointment: (
      input: Omit<Appointment, "id" | "restaurantId" | "createdAt"> & { id?: string },
    ) =>
      guarded(async () => {
        const existing = input.id ? get()?.appointments.find((a) => a.id === input.id) : undefined;
        const appointment = await repo.saveAppointment({
          ...input,
          id: input.id ?? newId(),
          restaurantId: rid(),
          createdAt: existing?.createdAt ?? stamp(),
        });
        set((d) => ({ ...d, appointments: replaceIn(d.appointments, appointment) }));
        return appointment;
      }),
    setAppointmentStatus: (id: string, status: Appointment["status"]) =>
      guarded(async () => {
        const a = get()?.appointments.find((x) => x.id === id);
        if (!a) return;
        const next = await repo.saveAppointment({ ...a, status });
        set((d) => ({ ...d, appointments: replaceIn(d.appointments, next) }));
      }),
    deleteAppointment: (id: string) =>
      guarded(async () => {
        await repo.deleteAppointment(id);
        set((d) => ({ ...d, appointments: d.appointments.filter((a) => a.id !== id) }));
      }),
    addMember: (email: string, role: Role) =>
      guarded(async () => {
        const team = await repo.addMember(email, role);
        set((d) => ({ ...d, team }));
      }),
    setMemberRole: (memberId: string, role: Role) =>
      guarded(async () => {
        const team = await repo.setMemberRole(memberId, role);
        set((d) => ({ ...d, team }));
      }),
    removeMember: (memberId: string) =>
      guarded(async () => {
        const team = await repo.removeMember(memberId);
        set((d) => ({ ...d, team }));
      }),
  };
  return actions;
}

export function PilotoProvider({
  children,
  repository,
  role,
}: {
  children: ReactNode;
  repository: PilotoRepository;
  role: Role;
}) {
  const [data, setDataState] = useState<WorkspaceData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [today, setToday] = useState("");
  const dataRef = useRef<WorkspaceData | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    repository.load().then(
      (d) => {
        if (cancelled) return;
        dataRef.current = d;
        setDataState(d);
      },
      (e: unknown) => {
        if (!cancelled) setLoadError(friendlyError(e));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repository, attempt]);

  useEffect(() => {
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = repository.subscribeToWorkspaceChanges(() => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => setAttempt((n) => n + 1), 150);
    });
    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      unsubscribe();
    };
  }, [repository]);

  const timezone = data?.restaurant.timezone;
  useEffect(() => {
    if (!timezone) return;
    const tick = () => setToday(todayIn(timezone));
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, [timezone]);

  const get = useCallback(() => dataRef.current, []);
  const set = useCallback<SetData>((fn) => {
    if (!dataRef.current) return;
    dataRef.current = fn(dataRef.current);
    setDataState(dataRef.current);
  }, []);

  const actions = useMemo(() => buildActions(repository, set, get), [repository, set, get]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo<PilotoContextValue>(
    () => ({ ready: data !== null && today !== "", loadError, reload, today, role, data, actions }),
    [data, loadError, reload, today, role, actions],
  );

  return <PilotoContext.Provider value={value}>{children}</PilotoContext.Provider>;
}

export function usePiloto() {
  const ctx = useContext(PilotoContext);
  if (!ctx) throw new Error("usePiloto must be used inside <PilotoProvider>");
  return ctx;
}

/** Non-null workspace data; only call inside a <WorkspaceGate>. */
export function useWorkspace() {
  const { data, today, actions, role } = usePiloto();
  if (!data) throw new Error("useWorkspace called before the workspace loaded");
  return { ...data, today, actions, role };
}

/** Whether the signed-in member's role allows an action (RLS enforces it server-side too). */
export function useCan(permission: Permission): boolean {
  return can(usePiloto().role, permission);
}
