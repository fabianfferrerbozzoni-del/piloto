import type { ReactNode } from "react";

import { AlertCircle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePiloto } from "@/lib/data/piloto-store";
import { cn } from "@/lib/utils";

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 md:py-10 lg:px-10", className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2 first-letter:uppercase">{eyebrow}</p>}
        <h1 className="font-display text-4xl leading-[1.05] text-foreground md:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Renders workspace screens only after the Supabase repository finishes loading. */
export function WorkspaceGate({ children }: { children: ReactNode }) {
  const { ready, loadError, reload } = usePiloto();
  if (loadError) {
    return (
      <Page>
        <div className="surface mx-auto max-w-xl p-8 text-center">
          <AlertCircle className="mx-auto size-8 text-destructive" />
          <h1 className="mt-4 font-display text-3xl">No se han podido cargar los datos</h1>
          <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
          <Button className="mt-6" onClick={reload}>
            <RefreshCw /> Reintentar
          </Button>
        </div>
      </Page>
    );
  }
  if (!ready) {
    return (
      <Page>
        <Skeleton className="mb-3 h-3 w-32" />
        <Skeleton className="mb-10 h-11 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="mt-6 h-72 rounded-xl" />
      </Page>
    );
  }
  return <>{children}</>;
}
