import { createFileRoute } from "@tanstack/react-router";

import { NichoLanding } from "@/components/landing/nicho-landing";

export const Route = createFileRoute("/otros")({
  head: () => ({
    meta: [
      { title: "Recepcionista con IA para tu negocio — Atendia" },
      {
        name: "description",
        content:
          "Prueba la recepcionista de voz de Atendia para veterinarios, fisios, mecánicos y más.",
      },
      { property: "og:title", content: "Recepcionista con IA para tu negocio — Atendia" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: () => <NichoLanding nicho="otros" />,
});
