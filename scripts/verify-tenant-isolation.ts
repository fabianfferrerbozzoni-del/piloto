// Verifies multi-tenant isolation against the connected Supabase project.
// Creates temporary users/restaurants with the service role, runs checks, then deletes them.
// Run: npx tsx scripts/verify-tenant-isolation.ts (needs SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY).
import { createClient } from "@supabase/supabase-js";
const URL = process.env.SUPABASE_URL!,
  PUB = process.env.SUPABASE_PUBLISHABLE_KEY!,
  SR = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const shim = (key: string) =>
  ((input: RequestInfo | URL, init: RequestInit = {}) => {
    const h = new Headers(init.headers);
    if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
      h.delete("Authorization");
    h.set("apikey", key);
    return fetch(input, { ...init, headers: h });
  }) as typeof fetch;
const opts = (k: string) => ({
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: shim(k) },
});
const admin = createClient(URL, SR, { auth: { persistSession: false, autoRefreshToken: false } });
const stamp = Date.now();
const users: string[] = [];
const restaurants: string[] = [];
const results: [string, boolean, string?][] = [];
const check = (name: string, ok: boolean, info?: string) => results.push([name, ok, info]);
async function mk(label: string) {
  const email = `piloto-iso-${label}-${stamp}@example.com`,
    password = `Pw-${stamp}-${label}!x`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  users.push(data.user!.id);
  const c = createClient(URL, PUB, opts(PUB));
  const s = await c.auth.signInWithPassword({ email, password });
  if (s.error) throw s.error;
  return { c, email, id: data.user!.id };
}
try {
  const A = await mk("a"),
    B = await mk("b"),
    S = await mk("s");
  const ra = await A.c.rpc("create_restaurant", { _name: "Rest A" });
  if (ra.error) throw ra.error;
  restaurants.push(ra.data!);
  const rb = await B.c.rpc("create_restaurant", { _name: "Rest B" });
  if (rb.error) throw rb.error;
  restaurants.push(rb.data!);
  const RA = ra.data!,
    RB = rb.data!;
  // B data
  const zb = await B.c
    .from("zones")
    .insert({ restaurant_id: RB, name: "Sala B" })
    .select()
    .single();
  const cb = await B.c
    .from("customers")
    .insert({ restaurant_id: RB, name: "Cliente B", phone: "600000002" })
    .select()
    .single();
  const tb = await B.c
    .from("tables")
    .insert({ restaurant_id: RB, zone_id: zb.data!.id, name: "B1", capacity: 4 })
    .select()
    .single();
  check(
    "B crea sus datos",
    !zb.error && !cb.error && !tb.error,
    zb.error?.message || cb.error?.message || tb.error?.message,
  );
  // A reads B
  for (const t of [
    "restaurants",
    "zones",
    "tables",
    "customers",
    "reservations",
    "opening_hours",
    "restaurant_members",
  ] as const) {
    const q =
      t === "restaurants"
        ? A.c.from(t).select("id").eq("id", RB)
        : A.c.from(t).select("*").eq("restaurant_id", RB);
    const r = await q;
    check(`A no ve ${t} de B`, !r.error && (r.data?.length ?? 0) === 0, r.error?.message);
  }
  const ins = await A.c.from("customers").insert({ restaurant_id: RB, name: "Intruso" });
  check("A no puede crear clientes en B", !!ins.error, ins.error?.message);
  const insz = await A.c.from("zones").insert({ restaurant_id: RB, name: "Intrusa" });
  check("A no puede crear zonas en B", !!insz.error, insz.error?.message);
  const upd = await A.c.from("restaurants").update({ name: "hack" }).eq("id", RB).select();
  check("A no puede editar restaurante B", (upd.data?.length ?? 0) === 0, upd.error?.message);
  // cross-tenant customer in A's reservation
  const za = await A.c
    .from("zones")
    .insert({ restaurant_id: RA, name: "Sala A" })
    .select()
    .single();
  const ta = await A.c
    .from("tables")
    .insert({ restaurant_id: RA, zone_id: za.data!.id, name: "A1", capacity: 4 })
    .select()
    .single();
  const xr = await A.c.from("reservations").insert({
    restaurant_id: RA,
    customer_id: cb.data!.id,
    reservation_date: "2030-01-10",
    start_time: "21:00",
    end_time: "22:30",
    party_size: 2,
  });
  check("A no puede usar un cliente de B", !!xr.error, xr.error?.message);
  const xz = await A.c
    .from("tables")
    .insert({ restaurant_id: RA, zone_id: zb.data!.id, name: "AX", capacity: 2 });
  check("A no puede usar una zona de B", !!xz.error, xz.error?.message);
  const xt = await A.c.from("reservations").insert({
    restaurant_id: RA,
    table_id: tb.data!.id,
    reservation_date: "2030-01-10",
    start_time: "21:00",
    end_time: "22:30",
    party_size: 2,
  });
  check("A no puede usar una mesa de B", !!xt.error, xt.error?.message);
  // overlap
  const r1 = await A.c.from("reservations").insert({
    restaurant_id: RA,
    table_id: ta.data!.id,
    reservation_date: "2030-01-10",
    start_time: "21:00",
    end_time: "22:30",
    party_size: 2,
    status: "confirmed",
    source: "walk_in",
  });
  const r2 = await A.c.from("reservations").insert({
    restaurant_id: RA,
    table_id: ta.data!.id,
    reservation_date: "2030-01-10",
    start_time: "22:00",
    end_time: "23:30",
    party_size: 2,
    status: "seated",
  });
  check("Reserva válida con canal walk_in", !r1.error, r1.error?.message);
  check(
    "Solape en la misma mesa rechazado",
    r2.error?.code === "23P01",
    r2.error?.code + " " + r2.error?.message,
  );
  // staff
  const add = await A.c.rpc("add_member_by_email", {
    _restaurant: RA,
    _email: S.email,
    _role: "staff",
  });
  check("A añade empleado registrado", !add.error, add.error?.message);
  const sz = await S.c.from("zones").insert({ restaurant_id: RA, name: "Staff zone" });
  check("Empleado no puede crear zonas", !!sz.error, sz.error?.message);
  const sr = await S.c.from("reservations").select("id").eq("restaurant_id", RA);
  check(
    "Empleado ve reservas de su restaurante",
    !sr.error && sr.data!.length === 1,
    sr.error?.message,
  );
  const st = await S.c.rpc("list_restaurant_team", { _restaurant: RA });
  check("Empleado no ve el equipo completo", !!st.error, st.error?.message);
  const promote = await S.c.rpc("set_member_role", { _member: add.data!, _role: "owner" });
  check("Empleado no puede ascenderse", !!promote.error, promote.error?.message);
  const team = await A.c.rpc("list_restaurant_team", { _restaurant: RA });
  check(
    "Propietario ve el equipo (2)",
    !team.error && team.data!.length === 2,
    team.error?.message,
  );
  const ownerRow = team.data!.find((m) => m.role === "owner");
  const lastOwner = await A.c.rpc("remove_member", { _member: ownerRow.member_id });
  check("No se puede quitar el último propietario", !!lastOwner.error, lastOwner.error?.message);
  const hrs = await A.c.rpc("replace_opening_hours", {
    _restaurant: RA,
    _hours: [
      { weekday: 0, opens_at: "13:00", closes_at: "16:00" },
      { weekday: 0, opens_at: "20:00", closes_at: "23:30" },
    ],
  });
  const hrsRead = await A.c.from("opening_hours").select("*").eq("restaurant_id", RA);
  check("Horarios con dos turnos", !hrs.error && hrsRead.data?.length === 2, hrs.error?.message);
  const sh = await S.c.rpc("replace_opening_hours", { _restaurant: RA, _hours: [] });
  check("Empleado no puede cambiar horarios", !!sh.error, sh.error?.message);
  const anon = createClient(URL, PUB, opts(PUB));
  const an = await anon.from("reservations").select("id");
  check("Sin sesión: acceso denegado", !!an.error, an.error?.code);
  const anr = await anon.rpc("create_restaurant", { _name: "x" });
  check("Sin sesión: no crea restaurantes", !!anr.error, anr.error?.code);
} catch (e) {
  console.error("ERROR", e);
} finally {
  if (restaurants.length) await admin.from("restaurants").delete().in("id", restaurants);
  for (const u of users) await admin.auth.admin.deleteUser(u);
  for (const [n, ok, info] of results) console.log(ok ? "✓" : "✗", n, ok ? "" : `→ ${info}`);
  const left = await admin.from("restaurants").select("id", { count: "exact", head: true });
  console.log("restaurantes restantes:", left.count);
}
