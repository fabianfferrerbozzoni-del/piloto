import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AuthLayout } from "@/components/auth/auth-layout";
import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage } from "@/lib/auth/memberships";

export const Route = createFileRoute("/restablecer")({
  head: () => ({
    meta: [
      { title: "Nueva contraseña — Atendia" },
      { name: "description", content: "Crea una nueva contraseña para tu cuenta de Atendia." },
      { property: "og:title", content: "Nueva contraseña — Atendia" },
      { property: "og:description", content: "Restablece el acceso a tu cuenta de Atendia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // The recovery link signs the user in; wait for that session before allowing the change.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => setReady((r) => r || Boolean(data.session)));
    const timer = setTimeout(() => setReady((r) => r ?? false), 4000);
    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Mínimo 8 caracteres.");
    if (password !== confirm) return setError("Las contraseñas no coinciden.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(authErrorMessage(error.message));
    toast.success("Contraseña actualizada");
    navigate({ to: "/panel", replace: true });
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-4xl leading-tight">Nueva contraseña</h1>
      {ready === false ? (
        <>
          <p className="mt-3 text-sm text-muted-foreground">
            El enlace no es válido o ha caducado. Pide uno nuevo desde la pantalla de acceso.
          </p>
          <Button className="mt-8" onClick={() => navigate({ to: "/auth", search: {} })}>
            Ir a entrar
          </Button>
        </>
      ) : (
        <form onSubmit={submit} className="mt-8 grid gap-4" noValidate>
          <Field label="Nueva contraseña" htmlFor="n-pass">
            <Input
              id="n-pass"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Field label="Repite la contraseña" htmlFor="n-pass2">
            <Input
              id="n-pass2"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" size="lg" disabled={busy || !ready}>
            Guardar contraseña
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
