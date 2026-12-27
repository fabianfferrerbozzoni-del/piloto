import { createFileRoute } from "@tanstack/react-router";

import { NichoPage } from "@/components/niches/nicho-page";
import { NICHOS } from "@/lib/niches/niches";

const nicho = NICHOS["restaurantes"];

export const Route = createFileRoute("/restaurantes")({
  head: () => ({
    meta: [
      { title: nicho.titulo },
      { name: "description", content: nicho.metaDescripcion },
      { property: "og:title", content: nicho.titulo },
      { property: "og:description", content: nicho.metaDescripcion },
      { property: "og:type", content: "website" },
    ],
  }),
  component: () => <NichoPage nicho={nicho} />,
});
