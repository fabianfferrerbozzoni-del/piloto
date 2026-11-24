<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Screens access data only through the `PilotoRepository` interface (`src/lib/data/repository.ts`) via `usePiloto`/`useWorkspace`; the browser-storage adapter is temporary so a Supabase adapter can replace it without UI changes.
- Every tenant-owned entity carries `restaurantId`; the backend draft in `docs/supabase/schema.sql` isolates tenants with RLS on `restaurant_id`. Keep types, schema and `ROLE_PERMISSIONS` in sync.
- Workspace data loads after hydration; data-dependent pages render inside `<WorkspaceGate>` to avoid SSR mismatches.
- Business rules (table status, overlaps, permissions) live in `src/lib/domain/rules.ts` with tests beside them.
- UI copy is Spanish; colors come only from tokens in `src/styles.css` (status tokens: free/occupied/reserved/pending/cancelled/done).
