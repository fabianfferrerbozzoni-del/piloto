import { createContext, useContext } from "react";

import type { Membership } from "@/lib/auth/memberships";

export interface WorkspaceContextValue {
  user: { id: string; email: string };
  memberships: Membership[];
  active: Membership;
  switchRestaurant: (restaurantId: string) => void;
  openCreateRestaurant: () => void;
  signOut: () => Promise<void>;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspaceSession() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspaceSession must be used inside <WorkspaceRoot>");
  return ctx;
}
