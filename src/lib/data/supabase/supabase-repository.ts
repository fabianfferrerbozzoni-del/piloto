import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { toISODate } from "@/lib/domain/dates";
import type { Role, TeamMember, WorkspaceData } from "@/lib/domain/types";
import { usaAgenda, type NichoId } from "@/lib/niches";

import type { PilotoRepository } from "../repository";
import {
  appointmentFromRow,
  appointmentToRow,
  professionalFromRow,
  professionalToRow,
  serviceFromRow,
  serviceToRow,
  type AgendaClient,
  type AppointmentRow,
  type ProfessionalRow,
  type ServiceRow,
} from "./agenda";
import {
  customerFromRow,
  customerToRow,
  hoursFromRows,
  hoursToShiftRows,
  reservationFromRow,
  reservationToRow,
  restaurantFromRow,
  type RestaurantRow,
  restaurantPatchToRow,
  roleFromDb,
  roleToDb,
  tableFromRow,
  tableToRow,
  zoneFromRow,
  zoneToRow,
} from "./mappers";

type Client = SupabaseClient<Database>;

const PAGE = 1000;
/** Reservations loaded around today; older history stays in the database. */
const PAST_DAYS = 180;
const FUTURE_DAYS = 365;

function must<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = must(await page(from, from + PAGE - 1));
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

/** Supabase-backed repository for one restaurant; RLS enforces access as the signed-in user. */
export function createSupabaseRepository(
  supabase: Client,
  restaurantId: string,
  role: Role,
  niche: NichoId = "restaurantes",
): PilotoRepository {
  const isAdmin = role !== "empleado";
  const agenda = usaAgenda(niche);
  // Las tablas de agenda aún no están en los tipos generados de Supabase.
  const loose = supabase as unknown as AgendaClient;

  async function loadTeam(): Promise<TeamMember[]> {
    if (!isAdmin) return [];
    const rows = must(await supabase.rpc("list_restaurant_team", { _restaurant: restaurantId }));
    return rows.map((m) => ({
      id: m.member_id,
      userId: m.user_id,
      email: m.email,
      role: roleFromDb(m.role),
      createdAt: m.created_at,
      lastSignInAt: m.last_sign_in_at ?? null,
    }));
  }

  async function loadAgenda(from: string, to: string) {
    if (!agenda) return { services: [], professionals: [], appointments: [] };
    const [services, professionals, appointments] = await Promise.all([
      loose
        .from("services")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .then(must<ServiceRow[]>),
      loose
        .from("professionals")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .then(must<ProfessionalRow[]>),
      fetchAll<AppointmentRow>((a, b) =>
        loose
          .from("appointments")
          .select("*")
          .eq("restaurant_id", restaurantId)
          .gte("appointment_date", from)
          .lte("appointment_date", to)
          .order("id")
          .range(a, b),
      ),
    ]);
    return {
      services: services.map(serviceFromRow),
      professionals: professionals.map(professionalFromRow),
      appointments: appointments.map(appointmentFromRow),
    };
  }

  return {
    subscribeToWorkspaceChanges(onChange) {
      const channel = supabase
        .channel(`piloto-workspace-${restaurantId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "reservations",
            filter: `restaurant_id=eq.${restaurantId}`,
          },
          onChange,
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "customers",
            filter: `restaurant_id=eq.${restaurantId}`,
          },
          onChange,
        );

      if (agenda) {
        channel.on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "appointments",
            filter: `restaurant_id=eq.${restaurantId}`,
          },
          onChange,
        );
      }
      channel.subscribe();

      return () => {
        void supabase.removeChannel(channel);
      };
    },

    async load(): Promise<WorkspaceData> {
      const now = new Date();
      const from = toISODate(new Date(now.getTime() - PAST_DAYS * 86_400_000));
      const to = toISODate(new Date(now.getTime() + FUTURE_DAYS * 86_400_000));

      const [restaurant, zones, tables, customers, reservations, hours, team, agendaRows] =
        await Promise.all([
          supabase.from("restaurants").select("*").eq("id", restaurantId).single().then(must),
          supabase.from("zones").select("*").eq("restaurant_id", restaurantId).then(must),
          supabase.from("tables").select("*").eq("restaurant_id", restaurantId).then(must),
          fetchAll((a, b) =>
            supabase
              .from("customers")
              .select("*")
              .eq("restaurant_id", restaurantId)
              .order("id")
              .range(a, b),
          ),
          fetchAll((a, b) =>
            supabase
              .from("reservations")
              .select("*")
              .eq("restaurant_id", restaurantId)
              .gte("reservation_date", from)
              .lte("reservation_date", to)
              .order("id")
              .range(a, b),
          ),
          supabase.from("opening_hours").select("*").eq("restaurant_id", restaurantId).then(must),
          loadTeam(),
          loadAgenda(from, to),
        ]);

      return {
        restaurant: restaurantFromRow(restaurant as RestaurantRow),
        zones: zones.map(zoneFromRow),
        tables: tables.map(tableFromRow),
        customers: customers.map(customerFromRow),
        reservations: reservations.map(reservationFromRow),
        hours: hoursFromRows(hours),
        team,
        ...agendaRows,
      };
    },

    async updateRestaurant(patch) {
      const { data: row, error } = await supabase
        .from("restaurants")
        .update(restaurantPatchToRow(patch))
        .eq("id", restaurantId)
        .select()
        .single();
      if (error) throw error;
      if (!row) throw new Error("No se encontró el restaurante o no tienes permiso para editarlo.");
      return restaurantFromRow(row);
    },

    async saveHours(hours) {
      must(
        await supabase.rpc("replace_opening_hours", {
          _restaurant: restaurantId,
          _hours: hoursToShiftRows(hours),
        }),
      );
      return hours;
    },

    async saveZone(zone) {
      return zoneFromRow(
        must(await supabase.from("zones").upsert(zoneToRow(zone)).select().single()),
      );
    },
    async deleteZone(id) {
      // Tables of a deleted zone are removed with it, as the app warns before deleting.
      must(
        await supabase.from("tables").delete().eq("zone_id", id).eq("restaurant_id", restaurantId),
      );
      must(await supabase.from("zones").delete().eq("id", id).eq("restaurant_id", restaurantId));
    },

    async saveTable(table) {
      return tableFromRow(
        must(await supabase.from("tables").upsert(tableToRow(table)).select().single()),
      );
    },
    async deleteTable(id) {
      must(await supabase.from("tables").delete().eq("id", id).eq("restaurant_id", restaurantId));
    },

    async saveCustomer(customer) {
      return customerFromRow(
        must(await supabase.from("customers").upsert(customerToRow(customer)).select().single()),
      );
    },
    async deleteCustomer(id) {
      must(
        await supabase.from("customers").delete().eq("id", id).eq("restaurant_id", restaurantId),
      );
    },

    async saveReservation(reservation) {
      return reservationFromRow(
        must(
          await supabase
            .from("reservations")
            .upsert(reservationToRow(reservation))
            .select()
            .single(),
        ),
      );
    },
    async deleteReservation(id) {
      must(
        await supabase.from("reservations").delete().eq("id", id).eq("restaurant_id", restaurantId),
      );
    },

    async saveService(service) {
      return serviceFromRow(
        must<ServiceRow>(
          await loose.from("services").upsert(serviceToRow(service)).select().single(),
        ),
      );
    },
    async deleteService(id) {
      must(await loose.from("services").delete().eq("id", id).eq("restaurant_id", restaurantId));
    },
    async saveProfessional(professional) {
      return professionalFromRow(
        must<ProfessionalRow>(
          await loose
            .from("professionals")
            .upsert(professionalToRow(professional))
            .select()
            .single(),
        ),
      );
    },
    async deleteProfessional(id) {
      must(
        await loose.from("professionals").delete().eq("id", id).eq("restaurant_id", restaurantId),
      );
    },
    async saveAppointment(appointment) {
      return appointmentFromRow(
        must<AppointmentRow>(
          await loose.from("appointments").upsert(appointmentToRow(appointment)).select().single(),
        ),
      );
    },
    async deleteAppointment(id) {
      must(
        await loose.from("appointments").delete().eq("id", id).eq("restaurant_id", restaurantId),
      );
    },

    async listTeam() {
      return loadTeam();
    },
    async addMember(email, memberRole) {
      must(
        await supabase.rpc("add_member_by_email", {
          _restaurant: restaurantId,
          _email: email,
          _role: roleToDb(memberRole),
        }),
      );
      return loadTeam();
    },
    async setMemberRole(memberId, memberRole) {
      must(
        await supabase.rpc("set_member_role", { _member: memberId, _role: roleToDb(memberRole) }),
      );
      return loadTeam();
    },
    async removeMember(memberId) {
      must(await supabase.rpc("remove_member", { _member: memberId }));
      return loadTeam();
    },
  };
}
