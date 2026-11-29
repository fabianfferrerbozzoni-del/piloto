import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { WorkspaceRoot } from "@/components/workspace/workspace-root";
import { supabase } from "@/integrations/supabase/client";
import { membershipsQuery } from "@/lib/auth/memberships";

// The session lives in browser storage, so this gate runs client-side only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
    return { user: { id: data.user.id, email: data.user.email ?? "" } };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(membershipsQuery(context.user.id)),
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  const { data: memberships } = useSuspenseQuery(membershipsQuery(user.id));
  return (
    <WorkspaceRoot user={user} memberships={memberships}>
      <Outlet />
    </WorkspaceRoot>
  );
}
