import { describe, expect, it } from "vitest";

import {
  can,
  canAccessSettings,
  findTableConflict,
  getTableStatus,
  isWithinOpeningHours,
  manageableRoles,
  requiresTable,
  weekdayOf,
} from "./rules";
import type { OpeningDay, Reservation } from "./types";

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

describe("requiresTable", () => {
  it("requires a table for active reservations only", () => {
    expect(requiresTable("confirmada")).toBe(true);
    expect(requiresTable("pendiente")).toBe(true);
    expect(requiresTable("sentada")).toBe(true);
    expect(requiresTable("cancelada")).toBe(false);
    expect(requiresTable("completada")).toBe(false);
  });
});

describe("opening hours", () => {
  // 2026-11-23 is a Monday (weekday 0); 2026-11-24 a Tuesday (weekday 1).
  const hours: OpeningDay[] = [
    {
      weekday: 0,
      closed: false,
      shifts: [
        { start: "13:00", end: "16:00" },
        { start: "20:00", end: "23:30" },
      ],
    },
    { weekday: 1, closed: true, shifts: [] },
  ];

  it("numbers weekdays from Monday", () => {
    expect(weekdayOf("2026-11-23")).toBe(0);
    expect(weekdayOf("2026-11-29")).toBe(6);
  });

  it("accepts a reservation inside a shift", () => {
    expect(
      isWithinOpeningHours({ date: "2026-11-23", time: "21:00", durationMin: 90 }, hours),
    ).toBe(true);
  });

  it("rejects a reservation that runs past the end of the shift", () => {
    expect(
      isWithinOpeningHours({ date: "2026-11-23", time: "15:00", durationMin: 90 }, hours),
    ).toBe(false);
  });

  it("rejects a reservation between shifts or on a closed day", () => {
    expect(
      isWithinOpeningHours({ date: "2026-11-23", time: "17:00", durationMin: 60 }, hours),
    ).toBe(false);
    expect(
      isWithinOpeningHours({ date: "2026-11-24", time: "21:00", durationMin: 60 }, hours),
    ).toBe(false);
  });

  it("rejects any reservation when no hours are configured", () => {
    expect(isWithinOpeningHours({ date: "2026-11-23", time: "21:00", durationMin: 60 }, [])).toBe(
      false,
    );
  });
});

describe("role access in the interface", () => {
  it("hides Configuración from employees", () => {
    expect(canAccessSettings("empleado")).toBe(false);
    expect(canAccessSettings("administrador")).toBe(true);
    expect(canAccessSettings("propietario")).toBe(true);
  });

  it("lets administrators manage employees only", () => {
    expect(manageableRoles("propietario")).toEqual(["propietario", "administrador", "empleado"]);
    expect(manageableRoles("administrador")).toEqual(["empleado"]);
    expect(manageableRoles("empleado")).toEqual([]);
  });
});
