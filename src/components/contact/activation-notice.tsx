import { Mail, MessageCircle, Sparkles, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { contactMailto, contactWhatsapp } from "@/lib/contact";
import { cn } from "@/lib/utils";

const COPY =
  "Tu cuenta y tu panel funcionan desde el primer momento. Para activar el asistente de reservas por WhatsApp y teléfono en tu restaurante, escríbenos y lo dejamos listo contigo.";

function Actions({ restaurantName }: { restaurantName?: string }) {
  const wa = contactWhatsapp(restaurantName);
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button asChild size="sm">
        <a href={contactMailto(restaurantName)}>
          <Mail /> Escribir por correo
        </a>
      </Button>
      {wa && (
        <Button asChild size="sm" variant="outline">
          <a href={wa} target="_blank" rel="noreferrer">
            <MessageCircle /> WhatsApp
          </a>
        </Button>
      )}
    </div>
  );
}

/** Aviso bajo el formulario de registro. */
export function SignupNotice() {
  return (
    <div className="mt-6 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm">
      <p className="flex items-center gap-2 font-medium text-foreground">
        <Sparkles className="size-4 text-primary" /> Para activar el asistente
      </p>
      <p className="mt-1 text-muted-foreground">
        Tras crear la cuenta, escríbenos por correo
        {contactWhatsapp() ? " o WhatsApp" : ""} y activamos el asistente de reservas en tu
        restaurante.
      </p>
    </div>
  );
}

/** Aviso tras registrarse (pantalla «Revisa tu correo»). */
export function PostSignupNotice({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-lg border border-primary/20 bg-primary-soft px-4 py-4 text-left text-sm",
        className,
      )}
    >
      <p className="font-medium text-foreground">Último paso: activa el asistente</p>
      <p className="mt-1 text-muted-foreground">{COPY}</p>
      <Actions />
    </div>
  );
}

const DISMISS_KEY = "piloto:activation-notice-dismissed";

function readDismissed(id: string): boolean {
  try {
    return localStorage.getItem(`${DISMISS_KEY}:${id}`) === "1";
  } catch {
    return false;
  }
}

/** Banner del panel; se puede cerrar y no vuelve a aparecer para ese restaurante en este navegador. */
export function PanelActivationBanner({
  restaurantId,
  restaurantName,
}: {
  restaurantId: string;
  restaurantName: string;
}) {
  const [hidden, setHidden] = useState(() => readDismissed(restaurantId));
  if (hidden) return null;
  return (
    <div className="relative border-b border-primary/20 bg-primary-soft px-5 py-4 pr-12 text-sm md:px-8">
      <p className="font-medium text-foreground">Activa el asistente de reservas</p>
      <p className="mt-1 max-w-3xl text-muted-foreground">{COPY}</p>
      <Actions restaurantName={restaurantName} />
      <button
        type="button"
        aria-label="Cerrar aviso"
        className="absolute right-3 top-3 rounded-md p-1.5 text-muted-foreground hover:bg-background/60 hover:text-foreground"
        onClick={() => {
          try {
            localStorage.setItem(`${DISMISS_KEY}:${restaurantId}`, "1");
          } catch {
            // sin almacenamiento: solo se cierra en esta visita
          }
          setHidden(true);
        }}
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
