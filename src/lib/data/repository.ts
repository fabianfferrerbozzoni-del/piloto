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
  TeamMember,
  WorkspaceData,
  Zone,
} from "@/lib/domain/types";

/**
 * Data access contract for one restaurant workspace (tenant). Screens only talk to this
 * interface; `createSupabaseRepository` implements it against the connected Supabase
 * project, where row-level security limits every query to the signed-in user's restaurants.
 */
export interface PilotoRepository {
  load(): Promise<WorkspaceData>;
  subscribeToWorkspaceChanges(onChange: () => void): () => void;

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

  saveService(service: Service): Promise<Service>;
  deleteService(id: string): Promise<void>;
  saveProfessional(professional: Professional): Promise<Professional>;
  deleteProfessional(id: string): Promise<void>;
  saveAppointment(appointment: Appointment): Promise<Appointment>;
  deleteAppointment(id: string): Promise<void>;

  listTeam(): Promise<TeamMember[]>;
  addMember(email: string, role: Role): Promise<TeamMember[]>;
  setMemberRole(memberId: string, role: Role): Promise<TeamMember[]>;
  removeMember(memberId: string): Promise<TeamMember[]>;
}

export function newId(): string {
  return crypto.randomUUID();
}
