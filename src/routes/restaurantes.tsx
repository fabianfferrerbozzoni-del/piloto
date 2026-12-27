import { createFileRoute } from "@tanstack/react-router";

import { VoiceDemo } from "@/components/demo/voice-demo";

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
  component: () => <VoiceDemo nicho="restaurantes" />,
});
