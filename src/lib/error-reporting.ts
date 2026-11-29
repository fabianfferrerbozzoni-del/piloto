/** Local error reporting hook. Replace or extend this module with your own observability service. */
export function reportError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  console.error("PILOTO application error", {
    message: error instanceof Error ? error.message : String(error),
    route: window.location.pathname,
    ...context,
    error,
  });
}
