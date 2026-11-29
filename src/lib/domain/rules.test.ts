import { describe, expect, it } from "vitest";

import { can, findTableConflict, getTableStatus } from "./rules";
import type { Reservation } from "./types";

function res(partial: Partial<Reservation>): Reservation {
  return {
    id: "r1",
    restaurantId: "rest",
    customerId: "c1",
    date: "2026-11-24",
    time: "21:00",
    durationMin: 90,
    partySize: 2,
    tableId: "t1",
    status: "confirmada",
    channel: "telefono",
    notes: "",
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

describe("table status", () => {
  it("is ocupada when a party is seated at the table today", () => {
    expect(getTableStatus("t1", [res({ status: "sentada" })], "2026-11-24")).toBe("ocupada");
  });

  it("is reservada when the table has a confirmed reservation today", () => {
    expect(getTableStatus("t1", [res({ status: "confirmada" })], "2026-11-24")).toBe("reservada");
  });

  it("is libre when today's only reservation was cancelled", () => {
    expect(getTableStatus("t1", [res({ status: "cancelada" })], "2026-11-24")).toBe("libre");
  });
});

describe("table conflicts", () => {
  it("flags an overlapping reservation on the same table", () => {
    const existing = res({ id: "a", time: "21:00", durationMin: 90 });
    const candidate = {
      id: "b",
      tableId: "t1",
      date: "2026-11-24",
      time: "22:00",
      durationMin: 90,
    };
    expect(findTableConflict(candidate, [existing])?.id).toBe("a");
  });

  it("allows a reservation that starts when the previous one ends", () => {
    const existing = res({ id: "a", time: "21:00", durationMin: 90 });
    const candidate = {
      id: "b",
      tableId: "t1",
      date: "2026-11-24",
      time: "22:30",
      durationMin: 90,
    };
    expect(findTableConflict(candidate, [existing])).toBeNull();
  });
});

describe("role permissions", () => {
  it("lets employees manage reservations", () => {
    expect(can("empleado", "reservas.gestionar")).toBe(true);
  });

  it("does not let employees change restaurant settings", () => {
    expect(can("empleado", "configuracion.restaurante")).toBe(false);
  });

  it("only owners manage other owners and admins", () => {
    expect(can("administrador", "equipo.propietarios")).toBe(false);
    expect(can("propietario", "equipo.propietarios")).toBe(true);
  });
});
