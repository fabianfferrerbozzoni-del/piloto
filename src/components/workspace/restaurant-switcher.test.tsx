import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Membership } from "@/lib/auth/memberships";

import { RestaurantSwitcher } from "./restaurant-switcher";
import { WorkspaceContext, type WorkspaceContextValue } from "./workspace-context";

const m = (id: string, name: string, role: Membership["role"] = "propietario"): Membership => ({
  memberId: `m-${id}`,
  restaurantId: id,
  restaurantName: name,
  role,
});

function renderWith(memberships: Membership[], overrides: Partial<WorkspaceContextValue> = {}) {
  const value: WorkspaceContextValue = {
    user: { id: "u1", email: "a@b.c" },
    memberships,
    active: memberships[0]!,
    switchRestaurant: vi.fn(),
    openCreateRestaurant: vi.fn(),
    signOut: vi.fn(),
    ...overrides,
  };
  render(
    <WorkspaceContext.Provider value={value}>
      <RestaurantSwitcher variant="sidebar" />
    </WorkspaceContext.Provider>,
  );
  return value;
}

function openMenu() {
  const trigger = screen.getByRole("button");
  fireEvent.keyDown(trigger, { key: "Enter" });
}

describe("RestaurantSwitcher", () => {
  it("muestra el restaurante activo y cambia al elegido", () => {
    const ctx = renderWith([m("r1", "Casa Pepe"), m("r2", "Bar Lola", "empleado")]);
    expect(screen.getByText("Casa Pepe")).toBeInTheDocument();
    openMenu();
    fireEvent.click(screen.getByText("Bar Lola"));
    expect(ctx.switchRestaurant).toHaveBeenCalledWith("r2");
  });

  it("abre el diálogo de crear restaurante", () => {
    const ctx = renderWith([m("r1", "Casa Pepe")]);
    openMenu();
    fireEvent.click(screen.getByText("Crear restaurante"));
    expect(ctx.openCreateRestaurant).toHaveBeenCalled();
  });

  it("desactiva crear al llegar al máximo de restaurantes propios", () => {
    const many = Array.from({ length: 10 }, (_, i) => m(`r${i}`, `Local ${i}`));
    renderWith(many);
    openMenu();
    expect(screen.getByText("Máximo de 10 alcanzado")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Crear restaurante/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });
});
