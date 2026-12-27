import { createFileRoute, notFound } from "@tanstack/react-router";

import { VoiceDemo } from "@/components/demo/voice-demo";
import { esNichoId } from "@/lib/niches";

export const Route = createFileRoute("/probar/$nicho")({
  beforeLoad: ({ params }) => {
    if (!esNichoId(params.nicho)) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Prueba la recepcionista con IA — Atendia" },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Demo,
});

function Demo() {
  const { nicho } = Route.useParams();
  return <VoiceDemo nicho={esNichoId(nicho) ? nicho : "restaurantes"} />;
}
