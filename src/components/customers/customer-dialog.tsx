import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/lib/data/piloto-store";
import { normalizePhone } from "@/lib/domain/rules";
import type { Customer } from "@/lib/domain/types";

const schema = z.object({
  name: z.string().trim().min(1, "Indica el nombre").max(120),
  phone: z
    .string()
    .trim()
    .min(6, "Indica un teléfono válido")
    .max(30)
    .regex(/^[\d\s+()-]+$/, "Solo números, espacios y +"),
  email: z.union([z.literal(""), z.string().trim().email("Correo no válido").max(160)]),
  notes: z.string().max(2000),
});

type Errors = Partial<Record<keyof z.infer<typeof schema>, string>>;

export function CustomerDialog({
  open,
  onOpenChange,
  customer,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  customer?: Customer | null;
  onSaved?: (c: Customer) => void;
}) {
  const { customers, actions } = useWorkspace();
  const [form, setForm] = useState({ name: "", phone: "", email: "", notes: "" });
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!open) return;
    setForm({
      name: customer?.name ?? "",
      phone: customer?.phone ?? "",
      email: customer?.email ?? "",
      notes: customer?.notes ?? "",
    });
    setErrors({});
  }, [open, customer]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const next: Errors = {};
      for (const i of parsed.error.issues) {
        const k = i.path[0] as keyof Errors;
        next[k] ??= i.message;
      }
      setErrors(next);
      return;
    }
    const dup = customers.find(
      (c) => c.id !== customer?.id && normalizePhone(c.phone) === normalizePhone(parsed.data.phone),
    );
    if (dup) {
      setErrors({ phone: `Ya existe un cliente con este teléfono: ${dup.name}` });
      return;
    }
    const saved = await actions.saveCustomer({
      ...(customer ? { id: customer.id } : {}),
      ...parsed.data,
    });
    toast.success(customer ? "Cliente actualizado" : "Cliente creado");
    onOpenChange(false);
    onSaved?.(saved);
  }

  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">
            {customer ? "Editar cliente" : "Nuevo cliente"}
          </DialogTitle>
          <DialogDescription>
            El teléfono identifica al cliente al crear reservas.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Field label="Nombre" htmlFor="c-name" error={errors.name}>
            <Input id="c-name" value={form.name} onChange={set("name")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Teléfono" htmlFor="c-phone" error={errors.phone}>
              <Input id="c-phone" type="tel" value={form.phone} onChange={set("phone")} />
            </Field>
            <Field label="Correo" htmlFor="c-email" error={errors.email}>
              <Input id="c-email" type="email" value={form.email} onChange={set("email")} />
            </Field>
          </div>
          <Field
            label="Notas"
            htmlFor="c-notes"
            error={errors.notes}
            hint="Alergias, preferencias, mesa favorita…"
          >
            <Textarea id="c-notes" rows={4} value={form.notes} onChange={set("notes")} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
            <Button type="submit">{customer ? "Guardar" : "Crear cliente"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
