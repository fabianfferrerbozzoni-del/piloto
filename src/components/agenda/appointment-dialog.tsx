import { AlertTriangle, UserCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/lib/data/piloto-store";
import { findProfessionalConflict } from "@/lib/domain/appointments";
import { CHANNEL_LABEL, RESERVATION_STATUS_LABEL } from "@/lib/domain/labels";
import { normalizePhone } from "@/lib/domain/rules";
import type { Appointment, AppointmentStatus, ReservationChannel } from "@/lib/domain/types";

const schema = z.object({
  name: z.string().trim().min(1, "Indica el nombre del cliente").max(120),
  phone: z
    .string()
    .trim()
    .min(6, "Indica un teléfono válido")
    .max(30)
    .regex(/^[\d\s+()-]+$/, "Solo números, espacios y +"),
  email: z.union([z.literal(""), z.string().trim().email("Correo no válido").max(160)]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige una fecha"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Elige una hora"),
  duration: z.number().int().min(5, "Duración no válida").max(480),
  notes: z.string().max(1000),
});

type FormErrors = Partial<Record<keyof z.infer<typeof schema>, string>>;

const NONE = "__none__";
const STATUSES: AppointmentStatus[] = [
  "pendiente",
  "confirmada",
  "completada",
  "cancelada",
  "no_presentada",
];

export interface AppointmentDefaults {
  date?: string;
  time?: string;
  professionalId?: string;
  customerId?: string;
}

export function AppointmentDialog({
  open,
  onOpenChange,
  appointment,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment?: Appointment | null;
  defaults?: AppointmentDefaults;
}) {
  const { customers, services, professionals, appointments, today, actions } = useWorkspace();
  const editing = Boolean(appointment);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [serviceId, setServiceId] = useState(NONE);
  const [professionalId, setProfessionalId] = useState(NONE);
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState("30");
  const [status, setStatus] = useState<AppointmentStatus>("confirmada");
  const [channel, setChannel] = useState<ReservationChannel>("telefono");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const activeServices = services.filter((s) => s.active || s.id === appointment?.serviceId);
  const activeProfessionals = professionals.filter(
    (p) => p.active || p.id === appointment?.professionalId,
  );

  useEffect(() => {
    if (!open) return;
    const customerId = appointment?.customerId ?? defaults?.customerId;
    const customer = customerId ? customers.find((c) => c.id === customerId) : undefined;
    setName(customer?.name ?? "");
    setPhone(customer?.phone ?? "");
    setEmail(customer?.email ?? "");
    setServiceId(appointment?.serviceId || NONE);
    setProfessionalId(appointment?.professionalId || defaults?.professionalId || NONE);
    setDate(appointment?.date ?? defaults?.date ?? today);
    setTime(appointment?.time ?? defaults?.time ?? "");
    setDuration(String(appointment?.durationMin ?? 30));
    setStatus(appointment?.status ?? "confirmada");
    setChannel(appointment?.channel ?? "telefono");
    setNotes(appointment?.notes ?? "");
    setErrors({});
    // Reset only when the dialog opens or the target appointment changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, appointment?.id]);

  function chooseService(id: string) {
    setServiceId(id);
    const s = services.find((x) => x.id === id);
    if (s) setDuration(String(s.durationMin));
  }

  const matchedCustomer = useMemo(() => {
    const key = normalizePhone(phone);
    if (key.length < 6 || editing) return null;
    return customers.find((c) => normalizePhone(c.phone) === key) ?? null;
  }, [phone, customers, editing]);

  const durationMin = Number(duration) || 0;
  const conflict =
    professionalId !== NONE && date && time && durationMin > 0
      ? findProfessionalConflict(
          {
            id: appointment?.id ?? "",
            professionalId,
            date,
            time,
            durationMin,
          },
          appointments,
        )
      : null;
  const conflictName = conflict
    ? (customers.find((c) => c.id === conflict.customerId)?.name ?? "otra cita")
    : "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({
      name,
      phone,
      email,
      date,
      time,
      duration: durationMin,
      notes,
    });
    if (!parsed.success) {
      const next: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormErrors;
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setSaving(true);
    try {
      const current = appointment
        ? customers.find((c) => c.id === appointment.customerId)
        : undefined;
      let customerId: string;
      if (current) {
        await actions.saveCustomer({
          ...current,
          name: parsed.data.name,
          phone: parsed.data.phone,
          email: parsed.data.email || current.email,
        });
        customerId = current.id;
      } else {
        customerId = await actions.resolveCustomer(
          parsed.data.name,
          parsed.data.phone,
          parsed.data.email,
        );
      }
      await actions.saveAppointment({
        ...(appointment ? { id: appointment.id } : {}),
        customerId,
        serviceId: serviceId === NONE ? "" : serviceId,
        professionalId: professionalId === NONE ? "" : professionalId,
        date: parsed.data.date,
        time: parsed.data.time,
        durationMin: parsed.data.duration,
        status,
        channel,
        notes: parsed.data.notes,
      });
      toast.success(editing ? "Cita actualizada" : "Cita creada");
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel() {
    if (!appointment) return;
    await actions.setAppointmentStatus(appointment.id, "cancelada");
    toast("Cita cancelada");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">
            {editing ? "Editar cita" : "Nueva cita"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Modifica los datos o cambia el estado de la cita."
              : "Si el teléfono ya existe, se vinculará a la ficha del cliente."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-6" noValidate>
          <section className="grid gap-4">
            <p className="eyebrow">Cliente</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre" htmlFor="c-name" error={errors.name}>
                <Input
                  id="c-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="off"
                />
              </Field>
              <Field
                label="Teléfono"
                htmlFor="c-phone"
                error={errors.phone}
                hint={
                  matchedCustomer && (
                    <span className="inline-flex items-center gap-1 text-primary">
                      <UserCheck className="size-3.5" /> Cliente existente: {matchedCustomer.name}
                    </span>
                  )
                }
              >
                <Input
                  id="c-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="off"
                />
              </Field>
              <Field
                label="Correo (opcional)"
                htmlFor="c-email"
                error={errors.email}
                className="sm:col-span-2"
              >
                <Input
                  id="c-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
            </div>
          </section>

          <section className="grid gap-4">
            <p className="eyebrow">Cita</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Servicio"
                hint={
                  services.length === 0
                    ? "Aún no hay servicios. Créalos en Servicios y equipo."
                    : undefined
                }
              >
                <Select value={serviceId} onValueChange={chooseService}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sin especificar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Sin especificar</SelectItem>
                    {activeServices.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} · {s.durationMin} min
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Profesional">
                <Select value={professionalId} onValueChange={setProfessionalId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sin asignar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Sin asignar</SelectItem>
                    {activeProfessionals.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Fecha" htmlFor="c-date" error={errors.date}>
                <Input
                  id="c-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
              <Field label="Hora" htmlFor="c-time" error={errors.time}>
                <Input
                  id="c-time"
                  type="time"
                  step={300}
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </Field>
              <Field label="Duración (min)" htmlFor="c-duration" error={errors.duration}>
                <Input
                  id="c-duration"
                  type="number"
                  min={5}
                  step={5}
                  inputMode="numeric"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                />
              </Field>
            </div>

            {conflict && (
              <div className="flex gap-2 rounded-lg bg-reserved-soft px-3 py-2.5 text-xs text-reserved">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <p>
                  Esa persona ya tiene la cita de {conflictName} a las {conflict.time}.
                </p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Estado">
                <Select value={status} onValueChange={(v) => setStatus(v as AppointmentStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((k) => (
                      <SelectItem key={k} value={k}>
                        {RESERVATION_STATUS_LABEL[k]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Canal de procedencia">
                <Select value={channel} onValueChange={(v) => setChannel(v as ReservationChannel)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CHANNEL_LABEL).map(([k, label]) => (
                      <SelectItem key={k} value={k}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field label="Notas (alergias, preferencias…)" htmlFor="c-notes" error={errors.notes}>
              <Textarea
                id="c-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </section>

          <DialogFooter className="gap-2 sm:justify-between">
            {editing && appointment?.status !== "cancelada" ? (
              <Button type="button" variant="ghost-destructive" onClick={handleCancel}>
                Cancelar cita
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cerrar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Guardando…" : editing ? "Guardar cambios" : "Crear cita"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
