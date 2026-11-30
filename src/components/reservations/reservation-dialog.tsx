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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/lib/data/piloto-store";
import { CHANNEL_LABEL, RESERVATION_STATUS_LABEL } from "@/lib/domain/labels";
import {
  findTableConflict,
  isWithinOpeningHours,
  normalizePhone,
  requiresTable,
  tableFits,
} from "@/lib/domain/rules";
import type { Reservation, ReservationChannel, ReservationStatus } from "@/lib/domain/types";

const schema = z.object({
  name: z.string().trim().min(1, "Indica el nombre del cliente").max(120),
  phone: z
    .string()
    .trim()
    .min(6, "Indica un teléfono válido")
    .max(30)
    .regex(/^[\d\s+()-]+$/, "Solo números, espacios y +"),
  email: z.union([z.literal(""), z.string().trim().email("Correo no válido").max(160)]),
  partySize: z.number().int().min(1, "Mínimo 1 comensal").max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige una fecha"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Elige una hora"),
  notes: z.string().max(1000),
});

type FormErrors = Partial<Record<keyof z.infer<typeof schema> | "table", string>>;

const DURATIONS = [60, 90, 120, 150, 180];
const NONE = "__none__";

export interface ReservationDefaults {
  date?: string;
  time?: string;
  tableId?: string | null;
  customerId?: string;
  status?: ReservationStatus;
  channel?: ReservationChannel;
}

export function ReservationDialog({
  open,
  onOpenChange,
  reservation,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reservation?: Reservation | null;
  defaults?: ReservationDefaults;
}) {
  const { customers, tables, zones, reservations, restaurant, hours, today, actions } =
    useWorkspace();
  const editing = Boolean(reservation);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [partySize, setPartySize] = useState("2");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState(restaurant.defaultDurationMin);
  const [tableId, setTableId] = useState<string>(NONE);
  const [status, setStatus] = useState<ReservationStatus>("confirmada");
  const [channel, setChannel] = useState<ReservationChannel>("telefono");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const customerId = reservation?.customerId ?? defaults?.customerId;
    const customer = customerId ? customers.find((c) => c.id === customerId) : undefined;
    setName(customer?.name ?? "");
    setPhone(customer?.phone ?? "");
    setEmail(customer?.email ?? "");
    setPartySize(String(reservation?.partySize ?? 2));
    setDate(reservation?.date ?? defaults?.date ?? today);
    setTime(reservation?.time ?? defaults?.time ?? "");
    setDuration(reservation?.durationMin ?? restaurant.defaultDurationMin);
    setTableId(reservation?.tableId ?? defaults?.tableId ?? NONE);
    setStatus(reservation?.status ?? defaults?.status ?? "confirmada");
    setChannel(reservation?.channel ?? defaults?.channel ?? "telefono");
    setNotes(reservation?.notes ?? "");
    setErrors({});
    // Reset only when the dialog opens or the target reservation changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reservation?.id]);

  const matchedCustomer = useMemo(() => {
    const key = normalizePhone(phone);
    if (key.length < 6 || editing) return null;
    return customers.find((c) => normalizePhone(c.phone) === key) ?? null;
  }, [phone, customers, editing]);

  const size = Number(partySize) || 0;
  const selectedTable = tableId !== NONE ? tables.find((t) => t.id === tableId) : undefined;
  const conflict =
    selectedTable && date && time
      ? findTableConflict(
          {
            id: reservation?.id ?? "",
            tableId: selectedTable.id,
            date,
            time,
            durationMin: duration,
          },
          reservations,
        )
      : null;
  const conflictName = conflict
    ? (customers.find((c) => c.id === conflict.customerId)?.name ?? "otra reserva")
    : "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ name, phone, email, partySize: size, date, time, notes });
    if (!parsed.success) {
      const next: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormErrors;
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }

    // Checks the database or the reservation bot would reject, before writing anything.
    const next: FormErrors = {};
    if (requiresTable(status) && tableId === NONE) {
      next.table = "Elige una mesa. Una reserva activa sin mesa bloquea las reservas por chat.";
    } else if (conflict) {
      next.table = `La mesa ya está reservada a esa hora (${conflictName}, ${conflict.time}).`;
    }
    const slotChanged =
      !reservation ||
      reservation.date !== parsed.data.date ||
      reservation.time !== parsed.data.time ||
      reservation.durationMin !== duration;
    if (
      slotChanged &&
      status !== "cancelada" &&
      !isWithinOpeningHours(
        { date: parsed.data.date, time: parsed.data.time, durationMin: duration },
        hours,
      )
    ) {
      next.time = hours.some((d) => !d.closed)
        ? "Fuera del horario de apertura de ese día."
        : "Configura primero los horarios en Configuración › Horarios.";
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setErrors({});

    setSaving(true);
    try {
      await actions.saveReservationWithCustomer(
        {
          name: parsed.data.name,
          phone: parsed.data.phone,
          email: parsed.data.email,
        },
        {
          ...(reservation ? { id: reservation.id } : {}),
          date: parsed.data.date,
          time: parsed.data.time,
          durationMin: duration,
          partySize: parsed.data.partySize,
          tableId: tableId === NONE ? null : tableId,
          status,
          channel,
          notes: parsed.data.notes,
        },
        reservation?.customerId || undefined,
      );
      toast.success(editing ? "Reserva actualizada" : "Reserva creada");
      onOpenChange(false);
    } catch {
      // The store already showed the error; keep the dialog open.
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel() {
    if (!reservation) return;
    await actions.setReservationStatus(reservation.id, "cancelada");
    toast("Reserva cancelada");
    onOpenChange(false);
  }

  const sortedZones = [...zones].sort((a, b) => a.sortOrder - b.sortOrder);
  const unzoned = tables.filter((t) => !zones.some((z) => z.id === t.zoneId));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">
            {editing ? "Editar reserva" : "Nueva reserva"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Modifica los datos o cambia el estado de la reserva."
              : "Si el teléfono ya existe, se vinculará a la ficha del cliente."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-6" noValidate>
          <section className="grid gap-4">
            <p className="eyebrow">Cliente</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre" htmlFor="r-name" error={errors.name}>
                <Input
                  id="r-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="off"
                />
              </Field>
              <Field
                label="Teléfono"
                htmlFor="r-phone"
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
                  id="r-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="off"
                />
              </Field>
              <Field
                label="Correo (opcional)"
                htmlFor="r-email"
                error={errors.email}
                className="sm:col-span-2"
              >
                <Input
                  id="r-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
            </div>
          </section>

          <section className="grid gap-4">
            <p className="eyebrow">Reserva</p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Field label="Comensales" htmlFor="r-size" error={errors.partySize}>
                <Input
                  id="r-size"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={partySize}
                  onChange={(e) => setPartySize(e.target.value)}
                />
              </Field>
              <Field label="Fecha" htmlFor="r-date" error={errors.date}>
                <Input
                  id="r-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
              <Field label="Hora" htmlFor="r-time" error={errors.time}>
                <Input
                  id="r-time"
                  type="time"
                  step={900}
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </Field>
              <Field label="Duración">
                <Select value={String(duration)} onValueChange={(v) => setDuration(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATIONS.map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d >= 60
                          ? `${Math.floor(d / 60)} h${d % 60 ? ` ${d % 60} min` : ""}`
                          : `${d} min`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field
              label="Mesa"
              error={errors.table}
              hint={
                tables.length === 0
                  ? "Aún no hay mesas. Créalas en Configuración › Zonas y mesas."
                  : undefined
              }
            >
              <Select value={tableId} onValueChange={setTableId}>
                <SelectTrigger>
                  <SelectValue
                    placeholder={requiresTable(status) ? "Elige una mesa" : "Sin asignar"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {!requiresTable(status) && <SelectItem value={NONE}>Sin asignar</SelectItem>}
                  {sortedZones.map((zone) => {
                    const zoneTables = tables.filter((t) => t.zoneId === zone.id && t.active);
                    if (zoneTables.length === 0) return null;
                    return (
                      <SelectGroup key={zone.id}>
                        <SelectLabel className="eyebrow">{zone.name}</SelectLabel>
                        {zoneTables.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name} · {t.capacity} pax{!tableFits(t, size) ? " (pequeña)" : ""}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    );
                  })}
                  {unzoned.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} · {t.capacity} pax
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {(conflict || (selectedTable && !tableFits(selectedTable, size))) && (
              <div className="flex gap-2 rounded-lg bg-reserved-soft px-3 py-2.5 text-xs text-reserved">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div className="space-y-0.5">
                  {conflict && (
                    <p>
                      Coincide con la reserva de {conflictName} a las {conflict.time} en esta mesa.
                    </p>
                  )}
                  {selectedTable && !tableFits(selectedTable, size) && (
                    <p>
                      {selectedTable.name} tiene capacidad para {selectedTable.capacity} y la
                      reserva es de {size}.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Estado">
                <Select value={status} onValueChange={(v) => setStatus(v as ReservationStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(RESERVATION_STATUS_LABEL).map(([k, label]) => (
                      <SelectItem key={k} value={k}>
                        {label}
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

            <Field
              label="Notas (alergias, celebración, preferencias…)"
              htmlFor="r-notes"
              error={errors.notes}
            >
              <Textarea
                id="r-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </section>

          <DialogFooter className="gap-2 sm:justify-between">
            {editing && reservation?.status !== "cancelada" ? (
              <Button type="button" variant="ghost-destructive" onClick={handleCancel}>
                Cancelar reserva
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cerrar
              </Button>
              <Button type="submit" disabled={saving}>
                {editing ? "Guardar cambios" : "Crear reserva"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
