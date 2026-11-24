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

/**
 * Data access contract for one restaurant workspace (tenant). The UI only talks to
 * this interface; `createLocalRepository` backs it with browser storage today and a
 * Supabase implementation can replace it without touching screens.
 */
export interface PilotoRepository {
  /** Loads (or provisions) the active workspace. */
  load(): Promise<WorkspaceData>;

  updateRestaurant(patch: Partial<Omit<Restaurant, "id" | "createdAt">>): Promise<Restaurant>;
  saveHours(hours: OpeningDay[]): Promise<OpeningDay[]>;

  saveZone(zone: Zone): Promise<Zone>;
  deleteZone(id: string): Promise<void>;

  saveTable(table: DiningTable): Promise<DiningTable>;
  deleteTable(id: string): Promise<void>;

  saveCustomer(customer: Customer): Promise<Customer>;
  deleteCustomer(id: string): Promise<void>;

  saveReservation(reservation: Reservation): Promise<Reservation>;
  deleteReservation(id: string): Promise<void>;

  saveEmployee(employee: Employee): Promise<Employee>;
  deleteEmployee(id: string): Promise<void>;
}

export function newId(): string {
  return crypto.randomUUID();
}
