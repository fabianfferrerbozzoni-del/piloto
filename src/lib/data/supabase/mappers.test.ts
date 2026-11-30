import { describe, expect, it } from "vitest";

import {
  channelFromDb,
  channelToDb,
  endTimeFor,
  friendlyError,
  hoursFromRows,
  hoursToShiftRows,
  roleFromDb,
  reservationFromRow,
  reservationToRow,
  roleToDb,
  sourceToDb,
  statusFromDb,
  statusToDb,
  type OpeningHoursRow,
  type ReservationRow,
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
  it("only writes sources accepted in production", () => {
    expect(channelToDb("telefono")).toBe("phone");
    expect(channelToDb("whatsapp")).toBe("whatsapp");
    expect(channelToDb("telegram")).toBe("telegram");
    expect(channelToDb("manual")).toBe("manual");
  });

  it("reads phone reservations (web or n8n) as Teléfono", () => {
    expect(channelFromDb("phone")).toBe("telefono");
  });

  it("reads unknown legacy sources as Manual and keeps them on save", () => {
    expect(channelFromDb("walk_in")).toBe("manual");
    expect(sourceToDb({ channel: "manual", source: "walk_in" })).toBe("walk_in");
  });

  it("reads Telegram reservations as Telegram", () => {
    expect(channelFromDb("telegram")).toBe("telegram");
  });

  it("keeps the stored source when the channel was not changed", () => {
    expect(sourceToDb({ channel: "telegram", source: "telegram" })).toBe("telegram");
    expect(sourceToDb({ channel: "telefono", source: "phone" })).toBe("phone");
  });

  it("writes the new channel when the user changes it", () => {
    expect(sourceToDb({ channel: "telefono", source: "telegram" })).toBe("phone");
    expect(sourceToDb({ channel: "whatsapp" })).toBe("whatsapp");
  });

  it("round-trips a Telegram reservation without changing its origin", () => {
    const row: ReservationRow = {
      id: "r1",
      restaurant_id: "rest",
      customer_id: "c1",
      reservation_date: "2026-11-24",
      start_time: "21:00:00",
      end_time: "22:30:00",
      party_size: 2,
      table_id: "t1",
      status: "confirmed",
      source: "telegram",
      notes: null,
      created_at: "",
    };
    const edited = { ...reservationFromRow(row), notes: "Cumpleaños" };
    expect(reservationToRow(edited).source).toBe("telegram");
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
