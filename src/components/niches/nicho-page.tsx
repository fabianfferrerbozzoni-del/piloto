import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Loader2, Mic, PhoneOff, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LogoMark, Wordmark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { CONTACT_EMAIL } from "@/lib/contact";
import {
  AVISO_NAVEGADOR_INTEGRADO,
  esErrorDePermiso,
  esNavegadorIntegrado,
  mensajeParaPermiso,
} from "@/lib/demo/mic-error";
import { LISTA_NICHOS, opcionesDeLlamada, type Nicho } from "@/lib/niches/niches";

function contactoNicho(nombre: string): string {
  const asunto = `Quiero Atendia para mi negocio (${nombre})`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(asunto)}`;
}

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
  start: (assistantId: string, overrides?: Record<string, unknown>) => Promise<unknown>;
  stop: () => void;
  on: (event: string, cb: (...args: unknown[]) => void) => void;
  removeAllListeners?: () => void;
};

export function NichoPage({ nicho }: { nicho: Nicho }) {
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
      await vapiRef.current.start(VAPI_ASSISTANT_ID, opcionesDeLlamada(nicho));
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

  const pasos = nicho.pasos;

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
              <Sparkles className="size-3.5 text-primary" /> {nicho.etiqueta}
            </span>
            <h1 className="mt-5 font-display text-4xl leading-[1.05] sm:text-5xl lg:text-6xl">
              {nicho.titular} <em className="text-primary">{nicho.titularEnfasis}</em>
            </h1>
            <p className="mt-4 text-base text-muted-foreground md:max-w-md">{nicho.descripcion}</p>
            <p className="mt-3 text-sm font-medium md:max-w-md">
              Pruébala ahora: llama como lo haría un cliente. Es una demostración y las citas son de
              prueba.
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
                  {copiado
                    ? "Enlace copiado. Pégalo en Chrome o Safari"
                    : "Copiar enlace para abrir en Chrome o Safari"}
                </Button>
              )}

              <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" /> No es una llamada real y no se graba el audio.
              </p>
            </div>

            <div className="mt-5 rounded-2xl border border-border bg-card/80 p-5 text-center">
              <p className="font-display text-2xl">
                {probada ? "¿Te ha gustado?" : "¿La quieres en tu negocio?"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {nicho.id === "restaurantes"
                  ? "Crea tu cuenta, da de alta tu restaurante y empieza a gestionar tus reservas."
                  : "Escríbenos y la dejamos lista para tu negocio."}
              </p>
              <Button
                asChild
                size="lg"
                className="mt-4 w-full"
                variant={probada ? "default" : "outline"}
              >
                {nicho.id === "restaurantes" ? (
                  <Link to="/auth" search={{ modo: "registro" }}>
                    {nicho.ctaRegistro} <ArrowRight />
                  </Link>
                ) : (
                  <a href={contactoNicho(nicho.nombre)}>
                    {nicho.ctaRegistro} <ArrowRight />
                  </a>
                )}
              </Button>
            </div>
          </div>
        </div>
      </main>

      <section className="relative z-10 border-t border-border bg-card">
        <div className="mx-auto max-w-5xl px-5 py-14">
          <h2 className="font-display text-3xl sm:text-4xl">Qué te aporta</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {nicho.beneficios.map((b) => (
              <div key={b.titulo} className="rounded-2xl border border-border bg-background p-6">
                <h3 className="font-medium">{b.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{b.texto}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <Link to="/" className="inline-flex items-center gap-1.5 hover:text-foreground">
              <ArrowLeft className="size-4" /> Elegir otro sector
            </Link>
            {LISTA_NICHOS.filter((n) => n.id !== nicho.id).map((n) => (
              <Link
                key={n.id}
                to={n.path}
                className="rounded-full border border-border bg-background px-3 py-1 hover:text-foreground"
              >
                {n.nombre}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
