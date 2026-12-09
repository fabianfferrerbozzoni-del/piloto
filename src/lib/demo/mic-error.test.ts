import { describe, expect, it } from "vitest";

import { esErrorDePermiso, esNavegadorIntegrado, mensajeParaPermiso } from "./mic-error";

describe("esNavegadorIntegrado", () => {
  it("detecta la app de Google en iOS y Android", () => {
    expect(
      esNavegadorIntegrado(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/300.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(true);
    expect(
      esNavegadorIntegrado(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 GoogleApp/15.0 GSA/15.0",
      ),
    ).toBe(true);
  });
  it("detecta Instagram y WebViews de iOS", () => {
    expect(
      esNavegadorIntegrado("Mozilla/5.0 (iPhone) AppleWebKit/605 Mobile/15E148 Instagram 300.0"),
    ).toBe(true);
    expect(
      esNavegadorIntegrado(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15 Mobile/15E148",
      ),
    ).toBe(true);
  });
  it("no marca Safari ni Chrome normales", () => {
    expect(
      esNavegadorIntegrado(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
    expect(
      esNavegadorIntegrado(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
      ),
    ).toBe(false);
  });
});

describe("esErrorDePermiso", () => {
  it("reconoce el error crudo del navegador", () => {
    expect(
      esErrorDePermiso(
        new Error(
          "The request is not allowed by the user agent or the platform in the current context, possibly because the user denied permission.",
        ),
      ),
    ).toBe(true);
    expect(esErrorDePermiso({ name: "NotAllowedError" })).toBe(true);
  });
  it("ignora otros errores", () => {
    expect(esErrorDePermiso(new Error("Network down"))).toBe(false);
  });
});

describe("mensajeParaPermiso", () => {
  it("pide abrir en Chrome o Safari en navegadores integrados", () => {
    const ua = "Mozilla/5.0 (iPhone) AppleWebKit/605 GSA/300.0 Mobile/15E148 Safari/604.1";
    expect(mensajeParaPermiso(ua)).toContain("Chrome o Safari");
    expect(mensajeParaPermiso("Mozilla/5.0 Chrome/120.0 Safari/537.36")).toContain("permiso");
  });
});
