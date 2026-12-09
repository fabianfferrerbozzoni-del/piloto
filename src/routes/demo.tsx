import { createFileRoute, Link } from "@tanstack/react-router";
import { Mic, PhoneOff, ShieldCheck, Loader2, Sparkles, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LogoMark, Wordmark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import {
  AVISO_NAVEGADOR_INTEGRADO,
  esErrorDePermiso,
  esNavegadorIntegrado,
  mensajeParaPermiso,
} from "@/lib/demo/mic-error";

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

// En móvil el audio tarda en activarse (permiso del micrófono, cambio de salida de audio).
// Si la llamada arranca a la vez, el saludo se emite antes de estar listo y se oye cortado.
// Se desbloquea dentro del gesto del usuario, antes de empezar la llamada.
async function prepararAudio(): Promise<void> {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) {
      const ctx = new AC();
      await ctx.resume();
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      setTimeout(() => void ctx.close(), 500);
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    // Margen para que el navegador móvil termine de enrutar el audio.
    await new Promise((r) => setTimeout(r, 600));
  } catch (e) {
    // Si el permiso falla, start() mostrará el error de micrófono habitual.
    if (esErrorDePermiso(e)) throw e;
  }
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
  const [turno, setTurno] = useState<"escucha" | "habla">("escucha");
  const [probada, setProbada] = useState(false);
  const [integrado, setIntegrado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const vapiRef = useRef<VapiClient | null>(null);

  useEffect(() => {
    setIntegrado(esNavegadorIntegrado(navigator.userAgent));
  }, []);

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiado(true);
    } catch {
      window.prompt("Copia este enlace y pégalo en Chrome o Safari:", window.location.href);
    }
  }

  // Convierte el error en un texto claro en español (y oculta el mensaje crudo del navegador).
  function textoDeError(e: unknown, prefijo: string): string {
    return esErrorDePermiso(e)
      ? mensajeParaPermiso(navigator.userAgent)
      : `${prefijo}: ${describirError(e)}`;
  }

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
          setTurno("escucha");
          setEstado("En llamada. Habla cuando quieras.");
        });
        vapi.on("call-end", () => {
          setFase("terminado");
          setProbada(true);
          setEstado("Llamada terminada. Puedes volver a probar.");
        });
        vapi.on("speech-start", () => {
          setTurno("habla");
          setEstado("Ella está hablando…");
        });
        vapi.on("speech-end", () => {
          setTurno("escucha");
          setEstado("Te escucha…");
        });
        vapi.on("error", (e) => {
          console.error("Error de Vapi:", describirError(e));
          setFase("inactivo");
          setEstado("Listo para hablar");
          setError(textoDeError(e, "Ha habido un problema con la llamada"));
        });
        vapiRef.current = vapi;
      }
      await prepararAudio();
      await vapiRef.current.start(VAPI_ASSISTANT_ID);
    } catch (e) {
      console.error("No se pudo iniciar Vapi:", describirError(e));
      setFase("inactivo");
      setEstado("Listo para hablar");
      setError(textoDeError(e, "No se pudo iniciar"));
    }
  }

  function colgar() {
    vapiRef.current?.stop();
  }

  const enLlamada = fase === "activo";
  const conectando = fase === "conectando";
  const hablando = enLlamada && turno === "habla";
  const escuchando = enLlamada && turno === "escucha";

  const etiqueta = conectando
    ? "Conectando"
    : hablando
      ? "Hablando"
      : escuchando
        ? "Escuchando"
        : "Listo";

  const pasos = [
    "Pulsa el botón y permite el micrófono.",
    "Di, por ejemplo: «Una mesa para 4 mañana a las 21:00».",
    "También puedes cambiar o cancelar una reserva.",
  ];

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -top-40 size-[30rem] rounded-full bg-primary-soft blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-48 -left-40 size-[26rem] rounded-full bg-primary-soft/70 blur-3xl"
      />

      <header className="relative z-10 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <LogoMark className="size-8" />
            <Wordmark />
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to="/auth">Iniciar sesión</Link>
          </Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 items-center px-5 py-10 md:py-16">
        <div className="grid w-full items-center gap-10 md:grid-cols-[1.05fr_1fr] md:gap-14">
          {/* Texto */}
          <div className="text-center md:text-left">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="size-3.5 text-primary" /> Demo de voz
            </span>
            <h1 className="mt-5 font-display text-4xl leading-[1.05] sm:text-5xl lg:text-6xl">
              Habla con tu futura <em className="text-primary">recepcionista.</em>
            </h1>
            <p className="mt-4 text-base text-muted-foreground md:max-w-md">
              Llama como lo haría un cliente. Es una demostración: las reservas son de prueba.
            </p>

            <ol className="mx-auto mt-6 max-w-sm space-y-3 text-left md:mx-0">
              {pasos.map((t, i) => (
                <li key={t} className="flex items-start gap-3 text-sm text-muted-foreground">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
                    {i + 1}
                  </span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Tarjeta de llamada */}
          <div className="mx-auto w-full max-w-md">
            <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-float sm:p-8">
              {integrado && (
                <div
                  role="note"
                  className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-3 text-left text-sm text-amber-900"
                >
                  {AVISO_NAVEGADOR_INTEGRADO}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="mt-2 w-full"
                    onClick={copiarEnlace}
                  >
                    {copiado ? "Enlace copiado. Pégalo en Chrome o Safari" : "Copiar enlace"}
                  </Button>
                </div>
              )}

              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                  enLlamada
                    ? "bg-primary-soft text-primary"
                    : conectando
                      ? "bg-muted text-foreground"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                <span
                  className={`size-2 rounded-full ${
                    enLlamada
                      ? "animate-pulse bg-primary"
                      : conectando
                        ? "animate-pulse bg-amber-500"
                        : "bg-muted-foreground/50"
                  }`}
                />
                {etiqueta}
              </span>

              {/* Botón principal con ondas */}
              <div className="relative mx-auto mt-8 flex size-44 items-center justify-center">
                {enLlamada && (
                  <>
                    <span
                      aria-hidden
                      className={`absolute inset-0 animate-ping rounded-full ${
                        hablando ? "bg-primary/25" : "bg-primary/10"
                      }`}
                      style={{ animationDuration: hablando ? "1.2s" : "2.4s" }}
                    />
                    <span
                      aria-hidden
                      className="absolute inset-3 rounded-full border border-primary/30"
                    />
                  </>
                )}
                <Button
                  type="button"
                  size="lg"
                  onClick={enLlamada ? colgar : iniciar}
                  disabled={conectando}
                  variant={enLlamada ? "destructive" : "default"}
                  aria-label={enLlamada ? "Colgar la llamada" : "Hablar con la recepcionista"}
                  className="relative size-32 flex-col gap-1 rounded-full text-base shadow-float"
                >
                  {conectando ? (
                    <Loader2 className="size-7 animate-spin" />
                  ) : enLlamada ? (
                    <PhoneOff className="size-7" />
                  ) : (
                    <Mic className="size-7" />
                  )}
                  {conectando ? "Conectando" : enLlamada ? "Colgar" : "Hablar"}
                </Button>
              </div>

              <p className="mt-6 min-h-6 text-base font-medium" aria-live="polite">
                {estado}
              </p>
              <p className="min-h-5 text-sm text-destructive" role="alert">
                {error}
              </p>
              {(error.includes("micrófono") || error.includes("Chrome o Safari")) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={copiarEnlace}
                >
                  {copiado ? "Enlace copiado. Pégalo en Chrome o Safari" : "Copiar enlace para abrir en Chrome o Safari"}
                </Button>
              )}

              <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" /> No es una llamada real y no se graba el audio.
              </p>
            </div>

            <div className="mt-5 rounded-2xl border border-border bg-card/80 p-5 text-center">
              <p className="font-display text-2xl">
                {probada ? "¿Te ha gustado?" : "¿La quieres en tu restaurante?"}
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
                  Registra tu restaurante <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
