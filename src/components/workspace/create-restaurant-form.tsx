import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import { z } from "zod";

import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/data/supabase/mappers";
import { NEGOCIO, NICHO_LISTA, type NichoId } from "@/lib/niches";
import { cn } from "@/lib/utils";

const schema = z.object({
  name: z.string().trim().min(1, "Indica el nombre del negocio").max(120),
  phone: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .regex(/^[\d\s+()-]{6,30}$/, "Teléfono no válido"),
  ]),
  email: z.union([z.literal(""), z.string().trim().email("Correo no válido").max(160)]),
  address: z.string().trim().max(200),
});

type Form = z.infer<typeof schema>;

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Madrid";
  } catch {
    return "Europe/Madrid";
  }
}

/** Elige el tipo de negocio: restaurante (mesas) o agenda de citas (estética, otros). */
export function NichoPicker({
  value,
  onChange,
}: {
  value: NichoId;
  onChange: (n: NichoId) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Tipo de negocio">
      {NICHO_LISTA.map((n) => (
        <button
          key={n.id}
          type="button"
          role="radio"
          aria-checked={value === n.id}
          onClick={() => onChange(n.id)}
          className={cn(
            "rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
            value === n.id
              ? "border-primary bg-primary-soft text-foreground"
              : "bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          <span className="block font-medium">{n.nombre}</span>
          <span className="mt-0.5 block text-xs">
            {n.id === "restaurantes" ? "Reservas y mesas" : "Agenda de citas"}
          </span>
        </button>
      ))}
    </div>
  );
}

export function CreateRestaurantForm({
  onCreated,
  niche = "restaurantes",
  submitLabel,
}: {
  onCreated: (restaurantId: string) => void;
  niche?: NichoId;
  submitLabel?: string;
}) {
  const textos = NEGOCIO[niche];
  const [form, setForm] = useState<Form>({ name: "", phone: "", email: "", address: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const next: Partial<Record<keyof Form, string>> = {};
      for (const i of parsed.error.issues) next[i.path[0] as keyof Form] ??= i.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setServerError("");
    setSaving(true);
    const args = {
      _name: parsed.data.name,
      _phone: parsed.data.phone,
      _email: parsed.data.email,
      _address: parsed.data.address,
      _timezone: browserTimeZone(),
    };
    // Los restaurantes siguen usando la función de siempre; los demás nichos, create_business.
    const { data, error } =
      niche === "restaurantes"
        ? await supabase.rpc("create_restaurant", args)
        : ((await (supabase as unknown as SupabaseClient).rpc("create_business", {
            ...args,
            _niche: niche,
          })) as { data: string | null; error: unknown });
    setSaving(false);
    if (error || !data) {
      setServerError(friendlyError(error));
      return;
    }
    onCreated(data);
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <Field label={textos.campoNombre} htmlFor="cr-name" error={errors.name}>
        <Input id="cr-name" value={form.name} onChange={set("name")} autoFocus />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Teléfono (opcional)" htmlFor="cr-phone" error={errors.phone}>
          <Input id="cr-phone" type="tel" value={form.phone} onChange={set("phone")} />
        </Field>
        <Field label="Correo (opcional)" htmlFor="cr-email" error={errors.email}>
          <Input id="cr-email" type="email" value={form.email} onChange={set("email")} />
        </Field>
      </div>
      <Field label="Dirección (opcional)" htmlFor="cr-address" error={errors.address}>
        <Input id="cr-address" value={form.address} onChange={set("address")} />
      </Field>
      {serverError && <p className="text-sm text-destructive">{serverError}</p>}
      <Button type="submit" size="lg" disabled={saving}>
        {saving ? "Creando…" : (submitLabel ?? textos.crear)}
      </Button>
    </form>
  );
}
