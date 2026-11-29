import { describe, expect, it } from "vitest";

import { safeRedirect } from "./memberships";

describe("post sign-in redirect", () => {
  it("returns to the page the user was trying to open", () => {
    expect(safeRedirect("/reservas?fecha=2026-11-24")).toBe("/reservas?fecha=2026-11-24");
  });

  it("never redirects to another site", () => {
    expect(safeRedirect("https://evil.example")).toBe("/panel");
    expect(safeRedirect("//evil.example")).toBe("/panel");
  });
});
