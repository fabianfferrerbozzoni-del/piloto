import { useState } from "react";
import { z } from "zod";

import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/data/supabase/mappers";

const schema = z.object({
  name: z.string().trim().min(1, "Indica el nombre del restaurante").max(120),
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

export function CreateRestaurantForm({
  onCreated,
  submitLabel = "Crear restaurante",
}: {
  onCreated: (restaurantId: string) => void;
  submitLabel?: string;
}) {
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
    const { data, error } = await supabase.rpc("create_restaurant", {
      _name: parsed.data.name,
      _phone: parsed.data.phone,
      _email: parsed.data.email,
      _address: parsed.data.address,
      _timezone: browserTimeZone(),
    });
    setSaving(false);
    if (error || !data) {
      setServerError(friendlyError(error));
      return;
    }
    onCreated(data);
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <Field label="Nombre del restaurante" htmlFor="cr-name" error={errors.name}>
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
        {saving ? "Creando…" : submitLabel}
      </Button>
    </form>
  );
}
