import type { ReactNode } from "react";

import { LogoMark, Wordmark } from "@/components/layout/logo";

export function AuthLayout({ children, tema }: { children: ReactNode; tema?: string | undefined }) {
  return (
    <div
      className={`${tema ? `tema-${tema} ` : ""}grid min-h-screen bg-background lg:grid-cols-[1fr_1.1fr]`}
    >
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <LogoMark className="text-sidebar-primary" />
          <Wordmark className="text-sidebar-accent-foreground" />
        </div>
        <div className="relative z-10">
          <p className="font-display text-6xl leading-[1.02] text-sidebar-accent-foreground">
            El servicio,
            <br />
            <em className="text-sidebar-primary">bajo control.</em>
          </p>
          <p className="mt-5 max-w-sm text-sm text-sidebar-muted">
            Reservas, sala, clientes y equipo de tu restaurante en un solo lugar.
          </p>
        </div>
        <p className="text-xs text-sidebar-muted">Atendia · Gestión para restaurantes</p>
        <svg
          viewBox="0 0 400 400"
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -right-24 size-[28rem] text-sidebar-border"
        >
          <circle cx="200" cy="200" r="190" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="200" cy="200" r="130" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="200" cy="200" r="70" fill="none" stroke="currentColor" strokeWidth="1" />
          <path d="M200 10 V390 M10 200 H390" stroke="currentColor" strokeWidth="1" />
        </svg>
      </aside>
      <main className="flex flex-col px-6 py-10 sm:px-10">
        <div className="mb-10 flex items-center gap-2 lg:hidden">
          <LogoMark className="size-7 text-primary" />
          <Wordmark className="text-foreground" />
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </main>
    </div>
  );
}
