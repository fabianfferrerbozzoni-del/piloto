import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";

import { AuthLayout } from "@/components/auth/auth-layout";
import { PostSignupNotice, SignupNotice } from "@/components/contact/activation-notice";
import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  authErrorMessage,
  readSignupNicho,
  safeRedirect,
  writeSignupNicho,
} from "@/lib/auth/memberships";
import { esNichoId, type NichoId } from "@/lib/niches";
import { cn } from "@/lib/utils";

type Mode = "entrar" | "registro" | "recuperar";

export const Route = createFileRoute("/auth")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { redirect?: string; modo?: "registro"; nicho?: NichoId } => ({
    ...(typeof s["redirect"] === "string" ? { redirect: s["redirect"] } : {}),
    ...(s["modo"] === "registro" ? { modo: "registro" as const } : {}),
    ...(esNichoId(s["nicho"]) ? { nicho: s["nicho"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Entrar — Atendia" },
      {
        name: "description",
        content:
          "Accede a Atendia para gestionar las reservas, mesas y clientes de tu restaurante.",
      },
      { property: "og:title", content: "Entrar — Atendia" },
      { property: "og:description", content: "Gestión inteligente para restaurantes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

const emailSchema = z.string().trim().email("Correo no válido").max(160);
const passwordSchema = z.string().min(8, "Mínimo 8 caracteres").max(72);

function AuthPage() {
  const { redirect, modo, nicho } = Route.useSearch();
  const navigate = useNavigate();
  // /auth?modo=registro (botón de la demo) abre directamente la pestaña "Crear cuenta".
  const [mode, setMode] = useState<Mode>(modo === "registro" ? "registro" : "entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [sent, setSent] = useState<null | "confirmar" | "recuperar">(null);
  const [busy, setBusy] = useState(false);
  const target = safeRedirect(redirect);
  // El sector llega desde la demo (/auth?modo=registro&nicho=estetica) y se recuerda hasta crear el negocio.
  useEffect(() => {
    if (nicho) writeSignupNicho(nicho);
  }, [nicho]);
  const sector = nicho ?? (modo === "registro" ? readSignupNicho() : null);

  // Already signed in: go straight to the app.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ href: target, replace: true });
    });
  }, [navigate, target]);

  function validate(needPassword: boolean) {
    const next: { email?: string; password?: string } = {};
    const e = emailSchema.safeParse(email);
    if (!e.success) next.email = e.error.issues[0]?.message ?? "Correo no válido";
    if (needPassword) {
      const p = passwordSchema.safeParse(password);
      if (!p.success) next.password = p.error.issues[0]?.message ?? "Contraseña no válida";
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!validate(mode !== "recuperar")) return;
    setBusy(true);
    try {
      if (mode === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return setError(authErrorMessage(error.message));
        navigate({ href: target, replace: true });
      } else if (mode === "registro") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (error) return setError(authErrorMessage(error.message));
        if (data.session) navigate({ href: target, replace: true });
        else setSent("confirmar");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/restablecer`,
        });
        if (error) return setError(authErrorMessage(error.message));
        setSent("recuperar");
      }
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <AuthLayout>
        <div className="text-center">
          <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary">
            <MailCheck className="size-6" />
          </div>
          <h1 className="font-display text-4xl">Revisa tu correo</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {sent === "confirmar"
              ? `Hemos enviado un enlace de confirmación a ${email}. Ábrelo para activar tu cuenta.`
              : `Si existe una cuenta con ${email}, recibirás un enlace para crear una nueva contraseña.`}
          </p>
          {sent === "confirmar" && <PostSignupNotice className="mt-6" />}
          <Button
            variant="outline"
            className="mt-8"
            onClick={() => {
              setSent(null);
              setMode("entrar");
            }}
          >
            Volver a entrar
          </Button>
        </div>
      </AuthLayout>
    );
  }

  const titles: Record<Mode, [string, string]> = {
    entrar: ["Bienvenido de nuevo", "Entra con tu correo y contraseña."],
    registro: [
      "Crea tu cuenta",
      sector === "estetica"
        ? "Después podrás crear tu centro y empezar a llevar tu agenda de citas."
        : sector === "otros"
          ? "Después podrás crear tu negocio y empezar a llevar tu agenda de citas."
          : "Después podrás crear tu restaurante o unirte al de tu equipo.",
    ],
    recuperar: ["Recupera el acceso", "Te enviaremos un enlace para crear una nueva contraseña."],
  };

  return (
    <AuthLayout tema={sector ?? undefined}>
      {mode !== "recuperar" && (
        <div className="mb-8 inline-flex w-full rounded-lg border bg-card p-1">
          {(["entrar", "registro"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setError("");
                setFieldErrors({});
              }}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-sm transition-colors",
                mode === m
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m === "entrar" ? "Entrar" : "Crear cuenta"}
            </button>
          ))}
        </div>
      )}
      <h1 className="font-display text-4xl leading-tight">{titles[mode][0]}</h1>
      <p className="mb-8 mt-2 text-sm text-muted-foreground">{titles[mode][1]}</p>

      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Correo" htmlFor="a-email" error={fieldErrors.email}>
          <Input
            id="a-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        {mode !== "recuperar" && (
          <Field
            label="Contraseña"
            htmlFor="a-password"
            error={fieldErrors.password}
            hint={mode === "registro" ? "Mínimo 8 caracteres." : undefined}
          >
            <Input
              id="a-password"
              type="password"
              autoComplete={mode === "entrar" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg" disabled={busy} className="mt-2">
          {mode === "entrar" ? "Entrar" : mode === "registro" ? "Crear cuenta" : "Enviar enlace"}
        </Button>
      </form>

      {mode === "registro" && <SignupNotice />}

      <div className="mt-6 text-center text-sm">
        {mode === "entrar" ? (
          <button
            type="button"
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            onClick={() => {
              setMode("recuperar");
              setError("");
            }}
          >
            ¿Has olvidado tu contraseña?
          </button>
        ) : mode === "recuperar" ? (
          <button
            type="button"
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            onClick={() => {
              setMode("entrar");
              setError("");
            }}
          >
            Volver a entrar
          </button>
        ) : null}
      </div>
    </AuthLayout>
  );
}
