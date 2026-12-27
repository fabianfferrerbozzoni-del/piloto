import { createFileRoute } from "@tanstack/react-router";

import { VoiceDemo } from "@/components/demo/voice-demo";

// Enlace histórico de la demo: sigue funcionando y abre la demo de restaurantes.
export const Route = createFileRoute("/demo")({
  head: () => ({
    meta: [
      { title: "Prueba la recepcionista con IA — Atendia" },
      {
        name: "description",
        content:
          "Habla con la recepcionista de voz de Atendia como si llamaras a tu restaurante y, si te gusta, crea tu cuenta.",
      },
      { property: "og:title", content: "Prueba la recepcionista con IA — Atendia" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: () => <VoiceDemo nicho="restaurantes" />,
});
