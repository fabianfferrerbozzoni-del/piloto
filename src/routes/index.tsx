import { createFileRoute, redirect } from "@tanstack/react-router";

// The app lives behind sign-in; the protected layout sends visitors without a session to /auth.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/panel" });
  },
});
