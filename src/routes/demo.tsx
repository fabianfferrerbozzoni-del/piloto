import { createFileRoute, redirect } from "@tanstack/react-router";

// La demo ahora vive en la sección de cada sector. Se conserva /demo para los enlaces antiguos.
export const Route = createFileRoute("/demo")({
  beforeLoad: () => {
    throw redirect({ to: "/restaurantes" });
  },
});
