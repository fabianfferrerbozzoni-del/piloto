import { describe, expect, it } from "vitest";

import { LISTA_NICHOS, NICHO_IDS, NICHOS, opcionesDeLlamada } from "./niches";

describe("nichos", () => {
  it("define los tres sectores con su ruta", () => {
    expect(NICHO_IDS).toEqual(["restaurantes", "estetica", "otros"]);
    expect(LISTA_NICHOS.map((n) => n.path)).toEqual(["/restaurantes", "/estetica", "/otros"]);
  });

  it("envía el nicho en los metadatos de la llamada", () => {
    for (const n of LISTA_NICHOS) {
      const o = opcionesDeLlamada(n);
      expect(o.metadata.nicho).toBe(n.id);
      expect(o.variableValues.nicho).toBe(n.id);
      expect(o.firstMessage).toBe(NICHOS[n.id].saludo);
    }
  });
});
