import { createFileRoute } from "@tanstack/react-router";

import { NichoLanding } from "@/components/landing/nicho-landing";

export const Route = createFileRoute("/restaurantes")({
  head: () => ({
    meta: [
      { title: "Recepcionista con IA para restaurantes — Atendia" },
      {
        name: "description",
        content: "Habla con la recepcionista de voz de Atendia como si llamaras a tu restaurante.",
      },
      { property: "og:title", content: "Recepcionista con IA para restaurantes — Atendia" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: () => <NichoLanding nicho="restaurantes" />,
});
