import { describe, expect, it } from "vitest";

import { findProfessionalConflict } from "./appointments";
import type { Appointment } from "./types";

const base: Appointment = {
  id: "a1",
  restaurantId: "r",
  customerId: "c",
  serviceId: "s",
  professionalId: "p1",
  date: "2026-12-28",
  time: "10:00",
  durationMin: 60,
  status: "confirmada",
  channel: "telefono",
  notes: "",
  createdAt: "",
};

const cand = (over: Partial<Appointment>) => ({ ...base, id: "new", ...over });

describe("findProfessionalConflict", () => {
  it("detects overlap for the same professional", () => {
    expect(findProfessionalConflict(cand({ time: "10:30" }), [base])?.id).toBe("a1");
  });
  it("allows back-to-back appointments", () => {
    expect(findProfessionalConflict(cand({ time: "11:00" }), [base])).toBeNull();
  });
  it("ignores other professionals, other days and cancelled ones", () => {
    expect(findProfessionalConflict(cand({ professionalId: "p2" }), [base])).toBeNull();
    expect(findProfessionalConflict(cand({ date: "2026-12-29" }), [base])).toBeNull();
    expect(findProfessionalConflict(cand({}), [{ ...base, status: "cancelada" }])).toBeNull();
  });
  it("ignores itself and appointments without professional", () => {
    expect(findProfessionalConflict({ ...base }, [base])).toBeNull();
    expect(findProfessionalConflict(cand({ professionalId: "" }), [base])).toBeNull();
  });
});
