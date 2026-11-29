import { describe, expect, it } from "vitest";

import {
  channelFromDb,
  channelToDb,
  endTimeFor,
  friendlyError,
  hoursFromRows,
  hoursToShiftRows,
  roleFromDb,
  roleToDb,
  statusFromDb,
  statusToDb,
  type OpeningHoursRow,
} from "./mappers";

describe("reservation status mapping", () => {
  it("stores 'En mesa' as seated and reads it back", () => {
    expect(statusToDb("sentada")).toBe("seated");
    expect(statusFromDb("seated")).toBe("sentada");
  });

  it("stores 'No presentada' as no_show", () => {
    expect(statusToDb("no_presentada")).toBe("no_show");
  });
});

describe("reservation channel mapping", () => {
  it("keeps correo, presencial and plataforma as their own channels", () => {
    expect(channelToDb("email")).toBe("email");
    expect(channelToDb("presencial")).toBe("walk_in");
    expect(channelToDb("plataforma")).toBe("platform");
  });

  it("reads legacy 'manual' reservations as Otro", () => {
    expect(channelFromDb("manual")).toBe("otro");
  });
});

describe("role mapping", () => {
  it("maps propietario/administrador/empleado to owner/admin/staff", () => {
    expect(roleToDb("propietario")).toBe("owner");
    expect(roleToDb("administrador")).toBe("admin");
    expect(roleToDb("empleado")).toBe("staff");
    expect(roleFromDb("staff")).toBe("empleado");
  });
});

describe("reservation end time", () => {
  it("adds the duration to the start time", () => {
    expect(endTimeFor("21:00", 90)).toBe("22:30");
  });

  it("caps reservations that would pass midnight at 23:59", () => {
    expect(endTimeFor("23:30", 90)).toBe("23:59");
  });
});

describe("opening hours", () => {
  const row = (weekday: number, opens: string, closes: string): OpeningHoursRow => ({
    id: `${weekday}-${opens}`,
    restaurant_id: "r",
    weekday,
    opens_at: `${opens}:00`,
    closes_at: `${closes}:00`,
    closed: false,
    created_at: "",
  });

  it("groups two shifts of the same weekday into one open day", () => {
    const days = hoursFromRows([row(0, "20:00", "23:30"), row(0, "13:00", "16:00")]);
    expect(days[0]?.shifts).toEqual([
      { start: "13:00", end: "16:00" },
      { start: "20:00", end: "23:30" },
    ]);
    expect(days[1]?.closed).toBe(true);
  });

  it("writes no rows for closed days", () => {
    const rows = hoursToShiftRows([
      { weekday: 2, closed: true, shifts: [{ start: "13:00", end: "16:00" }] },
    ]);
    expect(rows).toEqual([]);
  });
});

describe("friendly errors", () => {
  it("explains a double booking", () => {
    expect(friendlyError({ code: "23P01" })).toBe("La mesa ya está reservada en ese horario.");
  });
});
