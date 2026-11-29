# PILOTO project rules

- Screens access data only through `PilotoRepository` (`src/lib/data/repository.ts`) via `usePiloto` and `useWorkspace`.
- Every tenant-owned entity carries `restaurantId`. Keep domain types, Supabase database types, mappings, RLS, and `ROLE_PERMISSIONS` aligned.
- Never ship a Supabase secret/service role key to the browser. Public browser configuration uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Workspace data loads after hydration; data-dependent pages render inside `<WorkspaceGate>` to avoid SSR mismatches.
- Business rules (table status, overlaps, permissions) live in `src/lib/domain/rules.ts` with tests beside them.
- UI copy is Spanish; colors come from tokens in `src/styles.css` (status tokens: free/occupied/reserved/pending/cancelled/done).
- Supabase migrations are append-only and must be checked against the existing schema before changing production data.
