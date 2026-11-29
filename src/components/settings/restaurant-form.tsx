import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspace } from "@/lib/data/piloto-store";

const schema = z.object({
  name: z.string().trim().min(1, "Indica el nombre del restaurante").max(120),
  address: z.string().trim().max(200),
  phone: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .regex(/^[\d\s+()-]{6,30}$/, "Teléfono no válido"),
  ]),
  email: z.union([z.literal(""), z.string().trim().email("Correo no válido").max(160)]),
  defaultDurationMin: z.number().int().min(30).max(360),
});

type Form = z.infer<typeof schema>;
type Errors = Partial<Record<keyof Form, string>>;

export function RestaurantForm() {
  const { restaurant, actions } = useWorkspace();
  const pick = (r: typeof restaurant): Form => ({
    name: r.name,
    address: r.address,
    phone: r.phone,
    email: r.email,
    defaultDurationMin: r.defaultDurationMin,
  });
  const [form, setForm] = useState<Form>(() => pick(restaurant));
  const [errors, setErrors] = useState<Errors>({});

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setForm(pick(restaurant)), [restaurant]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const next: Errors = {};
      for (const i of parsed.error.issues) next[i.path[0] as keyof Form] ??= i.message;
      setErrors(next);
      return;
    }
    setErrors({});
    await actions.updateRestaurant(parsed.data);
    toast.success("Datos del restaurante guardados");
  }

  return (
    <form onSubmit={submit} className="surface grid gap-6 p-6" noValidate>
      <div>
        <h2 className="font-medium">Datos del restaurante</h2>
        <p className="text-sm text-muted-foreground">
          Información básica de tu espacio de trabajo.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Nombre comercial"
          htmlFor="rs-name"
          error={errors.name}
          className="sm:col-span-2"
        >
          <Input id="rs-name" value={form.name} onChange={set("name")} />
        </Field>
        <Field
          label="Dirección"
          htmlFor="rs-address"
          error={errors.address}
          className="sm:col-span-2"
        >
          <Input id="rs-address" value={form.address} onChange={set("address")} />
        </Field>
        <Field label="Teléfono" htmlFor="rs-phone" error={errors.phone}>
          <Input id="rs-phone" type="tel" value={form.phone} onChange={set("phone")} />
        </Field>
        <Field label="Correo" htmlFor="rs-email" error={errors.email}>
          <Input id="rs-email" type="email" value={form.email} onChange={set("email")} />
        </Field>
        <Field
          label="Duración habitual de una reserva"
          hint="Se usa para detectar solapes entre reservas de una misma mesa."
        >
          <Select
            value={String(form.defaultDurationMin)}
            onValueChange={(v) => setForm((f) => ({ ...f, defaultDurationMin: Number(v) }))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[60, 90, 120, 150, 180].map((d) => (
                <SelectItem key={d} value={String(d)}>
                  {d} minutos
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit">Guardar cambios</Button>
      </div>
    </form>
  );
}
