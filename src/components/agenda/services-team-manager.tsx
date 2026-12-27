import { Plus, Scissors, Sparkles, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/common/empty-state";
import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useCan, useWorkspace } from "@/lib/data/piloto-store";
import { formatPrice } from "@/lib/domain/appointments";
import type { Professional, Service } from "@/lib/domain/types";
import { NEGOCIO } from "@/lib/niches";

/** Catálogo de servicios y profesionales de un negocio de agenda. Solo propietario/administrador edita. */
export function ServicesTeamManager() {
  const canEdit = useCan("configuracion.restaurante");
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ServicesCard canEdit={canEdit} />
      <ProfessionalsCard canEdit={canEdit} />
    </div>
  );
}

function ServicesCard({ canEdit }: { canEdit: boolean }) {
  const { services, restaurant, actions } = useWorkspace();
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("30");
  const [price, setPrice] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    const mins = Number(duration);
    if (!trimmed) {
      toast.error("Indica el nombre del servicio");
      return;
    }
    if (!Number.isFinite(mins) || mins < 5 || mins > 480) {
      toast.error("Duración no válida (5–480 min)");
      return;
    }
    const euros = price.trim() === "" ? null : Number(price.replace(",", "."));
    if (euros !== null && (!Number.isFinite(euros) || euros < 0)) {
      toast.error("Precio no válido");
      return;
    }
    await actions.saveService({
      name: trimmed,
      durationMin: mins,
      priceCents: euros === null ? null : Math.round(euros * 100),
      active: true,
    });
    setName("");
    setPrice("");
  }

  async function addSuggested() {
    const have = new Set(services.map((s) => s.name.toLowerCase()));
    for (const s of NEGOCIO[restaurant.niche].serviciosSugeridos) {
      if (!have.has(s.name.toLowerCase())) {
        await actions.saveService({
          name: s.name,
          durationMin: s.durationMin,
          priceCents: null,
          active: true,
        });
      }
    }
  }

  return (
    <section className="surface overflow-hidden">
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <Scissors className="size-4 text-primary" />
        <h2 className="font-medium">Servicios</h2>
      </div>
      {services.length === 0 ? (
        <EmptyState
          compact
          icon={Scissors}
          title="Aún no hay servicios"
          description="Define lo que ofreces y cuánto dura cada cosa."
          action={
            canEdit && NEGOCIO[restaurant.niche].serviciosSugeridos.length > 0 ? (
              <Button variant="outline" size="sm" onClick={addSuggested}>
                <Sparkles /> Añadir los más habituales
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="divide-y">
          {services.map((s: Service) => (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{s.name}</p>
                <p className="text-xs text-muted-foreground">
                  {s.durationMin} min{s.priceCents !== null && ` · ${formatPrice(s.priceCents)}`}
                </p>
              </div>
              {canEdit && (
                <>
                  <Switch
                    checked={s.active}
                    aria-label={`${s.name} activo`}
                    onCheckedChange={(active) => actions.saveService({ ...s, active })}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Eliminar ${s.name}`}
                    onClick={() => actions.deleteService(s.id)}
                  >
                    <Trash2 />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <form
          onSubmit={add}
          className="grid gap-3 border-t p-5 sm:grid-cols-[1fr_6rem_6rem_auto] sm:items-end"
        >
          <Field label="Nuevo servicio" htmlFor="sv-name">
            <Input id="sv-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Min" htmlFor="sv-dur">
            <Input
              id="sv-dur"
              type="number"
              min={5}
              step={5}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </Field>
          <Field label="Precio €" htmlFor="sv-price">
            <Input
              id="sv-price"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
          <Button type="submit">
            <Plus /> Añadir
          </Button>
        </form>
      )}
    </section>
  );
}

function ProfessionalsCard({ canEdit }: { canEdit: boolean }) {
  const { professionals, actions } = useWorkspace();
  const [name, setName] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Indica el nombre");
      return;
    }
    await actions.saveProfessional({ name: trimmed, active: true });
    setName("");
  }

  return (
    <section className="surface overflow-hidden">
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <Users className="size-4 text-primary" />
        <h2 className="font-medium">Profesionales</h2>
      </div>
      {professionals.length === 0 ? (
        <EmptyState
          compact
          icon={Users}
          title="Aún no hay profesionales"
          description="Opcional: añade a quien atiende para repartir las citas y evitar solapes."
        />
      ) : (
        <ul className="divide-y">
          {professionals.map((p: Professional) => (
            <li key={p.id} className="flex items-center gap-3 px-5 py-3">
              <p className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</p>
              {canEdit && (
                <>
                  <Switch
                    checked={p.active}
                    aria-label={`${p.name} activo`}
                    onCheckedChange={(active) => actions.saveProfessional({ ...p, active })}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Eliminar ${p.name}`}
                    onClick={() => actions.deleteProfessional(p.id)}
                  >
                    <Trash2 />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <form
          onSubmit={add}
          className="grid gap-3 border-t p-5 sm:grid-cols-[1fr_auto] sm:items-end"
        >
          <Field label="Nuevo profesional" htmlFor="pr-name">
            <Input id="pr-name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Button type="submit">
            <Plus /> Añadir
          </Button>
        </form>
      )}
    </section>
  );
}
