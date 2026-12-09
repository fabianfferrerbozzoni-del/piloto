import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useCallback, useMemo, useState, type ReactNode } from "react";

import { PanelActivationBanner } from "@/components/contact/activation-notice";
import { AppShell } from "@/components/layout/app-shell";
import { LogoMark, Wordmark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import {
  membershipsQuery,
  readActiveRestaurant,
  writeActiveRestaurant,
  type Membership,
} from "@/lib/auth/memberships";
import { PilotoProvider } from "@/lib/data/piloto-store";
import { createSupabaseRepository } from "@/lib/data/supabase/supabase-repository";

import { CreateRestaurantForm } from "./create-restaurant-form";
import { WorkspaceContext, type WorkspaceContextValue } from "./workspace-context";

export function WorkspaceRoot({
  user,
  memberships,
  children,
}: {
  user: { id: string; email: string };
  memberships: Membership[];
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState<string | null>(() => readActiveRestaurant());
  const [createOpen, setCreateOpen] = useState(false);

  const active = memberships.find((m) => m.restaurantId === activeId) ?? memberships[0];

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    queryClient.removeQueries({ queryKey: ["memberships"] });
    navigate({ to: "/auth", search: {} });
  }, [navigate, queryClient]);

  const onCreated = useCallback(
    async (restaurantId: string) => {
      writeActiveRestaurant(restaurantId);
      setActiveId(restaurantId);
      setCreateOpen(false);
      await queryClient.invalidateQueries({ queryKey: membershipsQuery(user.id).queryKey });
      navigate({ to: "/panel" });
    },
    [navigate, queryClient, user.id],
  );

  const repository = useMemo(
    () => (active ? createSupabaseRepository(supabase, active.restaurantId, active.role) : null),
    [active],
  );

  if (!active || !repository) {
    return <Onboarding email={user.email} onCreated={onCreated} onSignOut={signOut} />;
  }

  const value: WorkspaceContextValue = {
    user,
    memberships,
    active,
    switchRestaurant: (id) => {
      writeActiveRestaurant(id);
      setActiveId(id);
      navigate({ to: "/panel" });
    },
    openCreateRestaurant: () => setCreateOpen(true),
    signOut,
  };

  return (
    <WorkspaceContext.Provider value={value}>
      <PilotoProvider key={active.restaurantId} repository={repository} role={active.role}>
        <AppShell
          banner={
            active.role === "propietario" ? (
              <PanelActivationBanner
                restaurantId={active.restaurantId}
                restaurantName={active.restaurantName}
              />
            ) : null
          }
        >
          {children}
        </AppShell>
      </PilotoProvider>
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl font-normal">
              Nuevo restaurante
            </DialogTitle>
            <DialogDescription>
              Tendrá sus propios datos y su propio equipo. Serás su propietario.
            </DialogDescription>
          </DialogHeader>
          <CreateRestaurantForm onCreated={onCreated} />
        </DialogContent>
      </Dialog>
    </WorkspaceContext.Provider>
  );
}

function Onboarding({
  email,
  onCreated,
  onSignOut,
}: {
  email: string;
  onCreated: (id: string) => void;
  onSignOut: () => void;
}) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1fr_1.2fr]">
      <aside className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <LogoMark className="text-sidebar-primary" />
          <Wordmark className="text-sidebar-accent-foreground" />
        </div>
        <div>
          <p className="font-display text-5xl leading-tight text-sidebar-accent-foreground">
            Un espacio propio
            <br />
            para tu restaurante.
          </p>
          <p className="mt-4 max-w-sm text-sm text-sidebar-muted">
            Tus reservas, mesas y clientes quedan separados de cualquier otro restaurante.
          </p>
        </div>
        <p className="text-xs text-sidebar-muted">{email}</p>
      </aside>
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <p className="eyebrow mb-2">Primer paso</p>
          <h1 className="font-display text-4xl leading-tight md:text-5xl">Crea tu restaurante</h1>
          <p className="mb-8 mt-2 text-sm text-muted-foreground">
            Serás su propietario. Después podrás añadir a tu equipo desde Configuración.
          </p>
          <CreateRestaurantForm onCreated={onCreated} />
          <Button variant="ghost" size="sm" className="mt-6" onClick={onSignOut}>
            <LogOut /> Cerrar sesión
          </Button>
        </div>
      </main>
    </div>
  );
}
