import { createFileRoute, Link } from "@tanstack/react-router";
import { Mic, PhoneOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LogoMark, Wordmark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";

// Clave PÚBLICA de Vapi (nunca la privada). Se define en .env.local / en el hosting.
const VAPI_PUBLIC_KEY = import.meta.env["VITE_VAPI_PUBLIC_KEY"] as string | undefined;
const VAPI_ASSISTANT_ID =
  (import.meta.env["VITE_VAPI_ASSISTANT_ID"] as string | undefined) ??
  "532d496d-21d1-4dd9-bd90-47c49d89b7da";

// Mensaje real del SDK o del navegador, ocultando cualquier clave o token.
function describirError(e: unknown): string {
  const err = e as {
    message?: unknown;
    errorMsg?: unknown;
    error?: { message?: unknown; msg?: unknown };
  } | null;
  const detalle = [err?.error?.message, err?.error?.msg, err?.errorMsg, err?.message, e].find(
    (v) => typeof v === "string" || Array.isArray(v),
  );
  const texto = Array.isArray(detalle) ? detalle.join(". ") : String(detalle ?? "desconocido");
  return VAPI_PUBLIC_KEY ? texto.split(VAPI_PUBLIC_KEY).join("[clave]") : texto;
}

type Fase = "inactivo" | "conectando" | "activo" | "terminado";

type VapiClient = {
  start: (assistantId: string) => Promise<unknown>;
  stop: () => void;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
  removeAllListeners?: () => void;
};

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
  component: DemoPage,
});

function DemoPage() {
  const [fase, setFase] = useState<Fase>("inactivo");
  const [estado, setEstado] = useState("Listo para hablar");
  const [error, setError] = useState("");
  const [probada, setProbada] = useState(false);
  const vapiRef = useRef<VapiClient | null>(null);

  useEffect(() => {
    return () => {
      try {
        vapiRef.current?.stop();
      } catch {
        /* sin llamada activa */
      }
    };
  }, []);

  async function iniciar() {
    setError("");
    if (!VAPI_PUBLIC_KEY) {
      setError("La demo todavía no está configurada (falta VITE_VAPI_PUBLIC_KEY).");
      return;
    }
    setFase("conectando");
    setEstado("Conectando…");
    try {
      if (!vapiRef.current) {
        // Carga diferida: el SDK solo se usa en el navegador.
        const modulo = (await import("@vapi-ai/web")).default as unknown;
        // El paquete es CommonJS: según el empaquetador, la clase llega en `default.default`.
        const Vapi = (
          typeof modulo === "function" ? modulo : (modulo as { default: unknown }).default
        ) as new (key: string) => unknown;
        const vapi = new Vapi(VAPI_PUBLIC_KEY) as unknown as VapiClient;
        vapi.on("call-start", () => {
          setFase("activo");
          setEstado("En llamada. Habla cuando quieras.");
        });
        vapi.on("call-end", () => {
          setFase("terminado");
          setProbada(true);
          setEstado("Llamada terminada. Puedes volver a probar.");
        });
        vapi.on("speech-start", () => setEstado("Ella está hablando…"));
        vapi.on("speech-end", () => setEstado("Te escucha…"));
        vapi.on("error", (e) => {
          console.error("Error de Vapi:", describirError(e));
          setFase("inactivo");
          setEstado("Listo para hablar");
          setError(`Ha habido un problema con la llamada: ${describirError(e)}`);
        });
        vapiRef.current = vapi;
      }
      await vapiRef.current.start(VAPI_ASSISTANT_ID);
    } catch (e) {
      console.error("No se pudo iniciar Vapi:", describirError(e));
      setFase("inactivo");
      setEstado("Listo para hablar");
      setError(`No se pudo iniciar: ${describirError(e)}`);
    }
  }

  function colgar() {
    vapiRef.current?.stop();
  }

  const enLlamada = fase === "activo";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <Link to="/" className="flex items-center gap-2">
          <LogoMark className="size-7 text-primary" />
          <Wordmark className="text-foreground" />
        </Link>
        <Button asChild variant="outline" size="sm">
          <Link to="/auth">Entrar</Link>
        </Button>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 pb-16">
        <div className="w-full max-w-md text-center">
          <span className="inline-block rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold tracking-wide text-primary">
            DEMO
          </span>
          <h1 className="mt-4 font-display text-4xl leading-tight">
            Prueba nuestra recepcionista con IA
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Habla con ella como si llamaras al restaurante. Es una demostración: las reservas son de
            prueba.
          </p>
          <ul className="mx-auto mt-5 max-w-xs list-disc space-y-1 pl-5 text-left text-sm text-muted-foreground">
            <li>Pulsa el botón y permite el micrófono.</li>
            <li>Prueba: «Quiero una mesa para 4 mañana a las 21:00».</li>
            <li>También puedes cambiar o cancelar una reserva.</li>
          </ul>

          <Button
            type="button"
            size="lg"
            onClick={enLlamada ? colgar : iniciar}
            disabled={fase === "conectando"}
            variant={enLlamada ? "destructive" : "default"}
            className="mx-auto mt-8 flex size-32 flex-col gap-1 rounded-full text-base"
          >
            {enLlamada ? <PhoneOff className="size-6" /> : <Mic className="size-6" />}
            {enLlamada ? "Colgar" : "Hablar"}
          </Button>
          <p className="mt-4 min-h-6 text-sm font-medium" aria-live="polite">
            {estado}
          </p>
          <p className="min-h-5 text-sm text-destructive">{error}</p>

          <div className="mt-8 rounded-xl border bg-card p-5">
            <p className="font-display text-2xl">
              {probada ? "¿Te ha gustado?" : "¿Quieres esto en tu restaurante?"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Crea tu cuenta, da de alta tu restaurante y empieza a gestionar tus reservas.
            </p>
            <Button
              asChild
              size="lg"
              className="mt-4 w-full"
              variant={probada ? "default" : "outline"}
            >
              <Link to="/auth" search={{ modo: "registro" }}>
                Registra tu restaurante
              </Link>
            </Button>
          </div>

          <p className="mt-6 text-xs text-muted-foreground">
            Asistente virtual de demostración. No es una llamada telefónica real y no se graba el
            audio.
          </p>
        </div>
      </main>
    </div>
  );
}
