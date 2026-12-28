import { createFileRoute } from "@tanstack/react-router";

import { NichoLanding } from "@/components/landing/nicho-landing";

export const Route = createFileRoute("/estetica")({
  head: () => ({
    meta: [
      { title: "Recepcionista con IA para belleza y estética — Atendia" },
      {
        name: "description",
        content:
          "Prueba la recepcionista de voz de Atendia para peluquerías, centros de estética y uñas.",
      },
      { property: "og:title", content: "Recepcionista con IA para belleza y estética — Atendia" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: () => <NichoLanding nicho="estetica" />,
});
