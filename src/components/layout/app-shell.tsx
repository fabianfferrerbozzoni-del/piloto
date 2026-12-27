import { Link, useRouterState } from "@tanstack/react-router";
import { CloudOff } from "lucide-react";
import type { ReactNode } from "react";

import { usePiloto } from "@/lib/data/piloto-store";
import { cn } from "@/lib/utils";

import { LogoMark, Wordmark } from "./logo";
import { navItemsFor } from "./nav-items";
import { NEGOCIO, type NichoId } from "@/lib/niches";

function useIsActive() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (to: string, exact: boolean) =>
    exact ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
}

export function AppShell({
  children,
  banner,
  niche = "restaurantes",
}: {
  children: ReactNode;
  banner?: ReactNode;
  niche?: NichoId;
}) {
  const NAV_ITEMS = navItemsFor(niche);
  const isActive = useIsActive();
  const { data } = usePiloto();
  const restaurantName = data?.restaurant.name || `Tu ${NEGOCIO[niche].nombre}`;

  return (
    <div className={`tema-${niche} flex min-h-screen w-full bg-background`}>
      {/* Desktop & tablet side navigation */}
      <aside className="sticky top-0 hidden h-screen w-[4.5rem] shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex lg:w-64">
        <div className="flex h-20 items-center gap-3 px-5">
          <LogoMark className="text-sidebar-primary" />
          <Wordmark className="hidden text-sidebar-accent-foreground lg:inline" />
        </div>

        <div className="mx-3 mb-6 hidden rounded-lg border border-sidebar-border bg-sidebar-accent/60 px-3 py-2.5 lg:block">
          <p className="text-[0.65rem] uppercase tracking-[0.12em] text-sidebar-muted">
            {NEGOCIO[niche].nombre}
          </p>
          <p className="truncate text-sm font-medium text-sidebar-accent-foreground">
            {restaurantName}
          </p>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Principal">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.to, item.exact);
            return (
              <Link
                key={item.to}
                to={item.to}
                title={item.label}
                className={cn(
                  "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                  "justify-center lg:justify-start",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}
              >
                {active && (
                  <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-sidebar-primary" />
                )}
                <item.icon
                  className={cn("size-[1.1rem] shrink-0", active && "text-sidebar-primary")}
                />
                <span className="hidden lg:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="m-3 flex items-center gap-2.5 rounded-lg px-3 py-3 text-sidebar-muted lg:border lg:border-sidebar-border">
          <CloudOff className="size-4 shrink-0" />
          <div className="hidden min-w-0 lg:block">
            <p className="text-xs font-medium text-sidebar-foreground">Modo local</p>
            <p className="text-[0.7rem] leading-tight">Base de datos sin conectar</p>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-sidebar px-4 text-sidebar-foreground md:hidden">
          <div className="flex items-center gap-2">
            <LogoMark className="size-6 text-sidebar-primary" />
            <Wordmark className="text-xl text-sidebar-accent-foreground" />
          </div>
          <span className="max-w-[45%] truncate text-xs text-sidebar-muted">{restaurantName}</span>
        </header>

        {banner}

        <main className="pb-safe-nav flex-1 md:pb-0">{children}</main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.to, item.exact);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex h-16 flex-col items-center justify-center gap-1 text-[0.68rem] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                  active && "bg-primary-soft",
                )}
              >
                <item.icon className="size-[1.15rem]" />
              </span>
              {"short" in item ? item.short : item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
