import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/lib/data/piloto-store";
import { WEEKDAY_LABEL } from "@/lib/domain/labels";
import { toMinutes } from "@/lib/domain/rules";
import type { OpeningDay } from "@/lib/domain/types";

export function HoursEditor() {
  const { hours, actions } = useWorkspace();
  const [draft, setDraft] = useState<OpeningDay[]>(hours);

  useEffect(() => setDraft(hours), [hours]);

  const update = (weekday: number, fn: (d: OpeningDay) => OpeningDay) =>
    setDraft((list) => list.map((d) => (d.weekday === weekday ? fn(d) : d)));

  const dirty = JSON.stringify(draft) !== JSON.stringify(hours);
  const invalid = draft.some(
    (d) =>
      !d.closed &&
      d.shifts.some(
        (s) => !s.start || !s.end || (toMinutes(s.end) <= toMinutes(s.start) && s.end !== "00:00"),
      ),
  );

  async function save() {
    if (invalid) {
      toast.error("Revisa los turnos: la hora de cierre debe ser posterior a la de apertura.");
      return;
    }
    await actions.saveHours(draft.map((d) => (d.closed ? { ...d } : d)));
    toast.success("Horarios guardados");
  }

  function copyToAll(from: OpeningDay) {
    setDraft((list) =>
      list.map((d) => ({ ...d, closed: from.closed, shifts: from.shifts.map((s) => ({ ...s })) })),
    );
  }

  return (
    <section className="surface overflow-hidden">
      <div className="flex flex-col gap-3 border-b p-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-medium">Horarios de apertura</h2>
          <p className="text-sm text-muted-foreground">
            Define los turnos de servicio de cada día.
          </p>
        </div>
        <Button onClick={save} disabled={!dirty}>
          Guardar horarios
        </Button>
      </div>
      <ul className="divide-y">
        {draft.map((day) => (
          <li
            key={day.weekday}
            className="grid gap-3 px-6 py-4 md:grid-cols-[14rem_1fr_auto] md:items-center"
          >
            <div className="flex items-center justify-between gap-3 md:grid md:grid-cols-[6.5rem_auto] md:justify-start">
              <span className="font-medium">{WEEKDAY_LABEL[day.weekday]}</span>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch
                  checked={!day.closed}
                  onCheckedChange={(open) =>
                    update(day.weekday, (d) => ({
                      ...d,
                      closed: !open,
                      shifts: open && d.shifts.length === 0 ? [{ start: "", end: "" }] : d.shifts,
                    }))
                  }
                  aria-label={`Abierto el ${WEEKDAY_LABEL[day.weekday]}`}
                />
                {day.closed ? "Cerrado" : "Abierto"}
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {day.closed ? (
                <span className="text-sm text-muted-foreground">—</span>
              ) : (
                <>
                  {day.shifts.map((s, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-1 rounded-lg border bg-background p-1"
                    >
                      <Input
                        type="time"
                        value={s.start}
                        aria-label="Apertura"
                        className="h-8 w-[6.5rem] border-0 shadow-none"
                        onChange={(e) =>
                          update(day.weekday, (d) => ({
                            ...d,
                            shifts: d.shifts.map((x, j) =>
                              j === i ? { ...x, start: e.target.value } : x,
                            ),
                          }))
                        }
                      />
                      <span className="text-muted-foreground">–</span>
                      <Input
                        type="time"
                        value={s.end}
                        aria-label="Cierre"
                        className="h-8 w-[6.5rem] border-0 shadow-none"
                        onChange={(e) =>
                          update(day.weekday, (d) => ({
                            ...d,
                            shifts: d.shifts.map((x, j) =>
                              j === i ? { ...x, end: e.target.value } : x,
                            ),
                          }))
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label="Quitar turno"
                        onClick={() =>
                          update(day.weekday, (d) => ({
                            ...d,
                            shifts: d.shifts.filter((_, j) => j !== i),
                          }))
                        }
                      >
                        <X />
                      </Button>
                    </div>
                  ))}
                  {day.shifts.length < 3 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        update(day.weekday, (d) => ({
                          ...d,
                          shifts: [...d.shifts, { start: "", end: "" }],
                        }))
                      }
                    >
                      <Plus /> Turno
                    </Button>
                  )}
                </>
              )}
            </div>
            <Button
              variant="link"
              size="sm"
              className="justify-start px-0 text-xs md:justify-end"
              onClick={() => copyToAll(day)}
            >
              Copiar a todos
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
