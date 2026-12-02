import { Check, ChevronsUpDown, Plus, Store } from "lucide-react";
import { useContext } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABEL } from "@/lib/domain/labels";
import { cn } from "@/lib/utils";

import { WorkspaceContext } from "./workspace-context";

/** Same limit enforced by the `create_restaurant` RPC (restaurants owned per user). */
const MAX_OWNED_RESTAURANTS = 10;

type Variant = "sidebar" | "sidebar-compact" | "mobile";

/**
 * Selector del restaurante activo. Cambiar de restaurante solo cambia la preferencia de
 * interfaz (persistida en localStorage); el aislamiento real lo garantiza la RLS.
 */
export function RestaurantSwitcher({
  variant,
  activeName,
  className,
}: {
  variant: Variant;
  /** Nombre ya cargado del restaurante activo (refleja cambios hechos en Configuración). */
  activeName?: string | undefined;
  className?: string;
}) {
  const ctx = useContext(WorkspaceContext);
  const name = activeName || ctx?.active.restaurantName || "Tu restaurante";

  // Fuera de <WorkspaceRoot> (p. ej. tests) se muestra solo el nombre.
  if (!ctx) {
    return variant === "mobile" ? (
      <span className={cn("max-w-[45%] truncate text-xs text-sidebar-muted", className)}>
        {name}
      </span>
    ) : null;
  }

  const { memberships, active, switchRestaurant, openCreateRestaurant } = ctx;
  const owned = memberships.filter((m) => m.role === "propietario").length;
  const canCreate = owned < MAX_OWNED_RESTAURANTS;

  const trigger =
    variant === "sidebar" ? (
      <button
        type="button"
        className={cn(
          "flex w-full items-center gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/60 px-3 py-2.5 text-left transition-colors hover:bg-sidebar-accent",
          className,
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[0.65rem] uppercase tracking-[0.12em] text-sidebar-muted">
            Restaurante
          </span>
          <span className="block truncate text-sm font-medium text-sidebar-accent-foreground">
            {name}
          </span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-sidebar-muted" />
      </button>
    ) : variant === "sidebar-compact" ? (
      <button
        type="button"
        title={`Restaurante: ${name}`}
        aria-label={`Restaurante: ${name}. Cambiar restaurante`}
        className={cn(
          "flex size-10 items-center justify-center rounded-lg text-sidebar-muted transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
          className,
        )}
      >
        <Store className="size-[1.1rem]" />
      </button>
    ) : (
      <button
        type="button"
        aria-label={`Restaurante: ${name}. Cambiar restaurante`}
        className={cn(
          "flex max-w-[55%] items-center gap-1 rounded-md px-2 py-1 text-xs text-sidebar-muted transition-colors hover:text-sidebar-accent-foreground",
          className,
        )}
      >
        <span className="truncate">{name}</span>
        <ChevronsUpDown className="size-3.5 shrink-0" />
      </button>
    );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent
        align={variant === "mobile" ? "end" : "start"}
        side={variant === "sidebar-compact" ? "right" : "bottom"}
        className="w-64"
      >
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          Tus restaurantes
        </DropdownMenuLabel>
        {memberships.map((m) => {
          const isActive = m.restaurantId === active.restaurantId;
          return (
            <DropdownMenuItem
              key={m.restaurantId}
              onSelect={() => {
                if (!isActive) switchRestaurant(m.restaurantId);
              }}
              className="gap-2"
            >
              <Check className={cn("size-4 shrink-0", !isActive && "invisible")} />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{isActive ? name : m.restaurantName}</span>
                <span className="block text-xs text-muted-foreground">{ROLE_LABEL[m.role]}</span>
              </span>
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={!canCreate}
          onSelect={() => openCreateRestaurant()}
          className="gap-2"
        >
          <Plus className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">
            Crear restaurante
            {!canCreate && (
              <span className="block text-xs text-muted-foreground">
                Máximo de {MAX_OWNED_RESTAURANTS} alcanzado
              </span>
            )}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
