import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/common/empty-state";
import { Field } from "@/components/common/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/lib/data/piloto-store";
import { SHAPE_LABEL } from "@/lib/domain/labels";
import type { DiningTable, TableShape } from "@/lib/domain/types";
import { Armchair, LayoutGrid } from "lucide-react";

export function ZonesTablesManager() {
  const { zones, tables, actions } = useWorkspace();
  const [newZone, setNewZone] = useState("");
  const [editingZone, setEditingZone] = useState<{ id: string; name: string } | null>(null);
  const [tableDialog, setTableDialog] = useState<{
    open: boolean;
    table: Partial<DiningTable> | null;
  }>({
    open: false,
    table: null,
  });

  const sorted = [...zones].sort((a, b) => a.sortOrder - b.sortOrder);

  async function addZone(e: React.FormEvent) {
    e.preventDefault();
    const name = newZone.trim().slice(0, 60);
    if (!name) return;
    await actions.saveZone({ name });
    setNewZone("");
    toast.success(`Zona «${name}» creada`);
  }

  return (
    <div className="space-y-6">
      <section className="surface p-6">
        <h2 className="font-medium">Zonas</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Sala, terraza, barra, reservado… Agrupa tus mesas por espacios.
        </p>
        <form onSubmit={addZone} className="flex gap-2">
          <Input
            value={newZone}
            onChange={(e) => setNewZone(e.target.value)}
            placeholder="Nombre de la zona"
            className="max-w-xs"
          />
          <Button type="submit" disabled={!newZone.trim()}>
            <Plus /> Añadir zona
          </Button>
        </form>
      </section>

      {sorted.length === 0 ? (
        <div className="surface">
          <EmptyState
            icon={LayoutGrid}
            title="Sin zonas"
            description="Crea al menos una zona para poder añadir mesas."
          />
        </div>
      ) : (
        sorted.map((zone) => {
          const zt = tables
            .filter((t) => t.zoneId === zone.id)
            .sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
          const isEditing = editingZone?.id === zone.id;
          return (
            <section key={zone.id} className="surface overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
                {isEditing ? (
                  <form
                    className="flex items-center gap-1"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const name = editingZone.name.trim().slice(0, 60);
                      if (name) await actions.saveZone({ ...zone, name });
                      setEditingZone(null);
                    }}
                  >
                    <Input
                      autoFocus
                      value={editingZone.name}
                      onChange={(e) => setEditingZone({ id: zone.id, name: e.target.value })}
                      className="h-8"
                    />
                    <Button type="submit" size="icon" variant="ghost" aria-label="Guardar">
                      <Check />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Cancelar"
                      onClick={() => setEditingZone(null)}
                    >
                      <X />
                    </Button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-2xl">{zone.name}</h3>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      aria-label="Renombrar zona"
                      onClick={() => setEditingZone({ id: zone.id, name: zone.name })}
                    >
                      <Pencil />
                    </Button>
                  </div>
                )}
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="soft"
                    onClick={() => setTableDialog({ open: true, table: { zoneId: zone.id } })}
                  >
                    <Plus /> Mesa
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost-destructive"
                    aria-label="Eliminar zona"
                    onClick={async () => {
                      if (
                        zt.length > 0 &&
                        !window.confirm(
                          `Se eliminarán también ${zt.length} mesas de «${zone.name}». ¿Continuar?`,
                        )
                      )
                        return;
                      await actions.deleteZone(zone.id);
                      toast("Zona eliminada");
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              {zt.length === 0 ? (
                <p className="px-5 py-6 text-sm text-muted-foreground">Sin mesas en esta zona.</p>
              ) : (
                <ul className="divide-y">
                  {zt.map((t) => (
                    <li key={t.id} className="flex items-center gap-4 px-5 py-3">
                      <span className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                        <Armchair className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{t.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {t.capacity} plazas · {SHAPE_LABEL[t.shape]}
                          {!t.active && " · Inactiva"}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Editar ${t.name}`}
                        onClick={() => setTableDialog({ open: true, table: t })}
                      >
                        <Pencil />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}

      <TableDialog
        open={tableDialog.open}
        table={tableDialog.table}
        onOpenChange={(open) => setTableDialog((d) => ({ ...d, open }))}
      />
    </div>
  );
}

function TableDialog({
  open,
  table,
  onOpenChange,
}: {
  open: boolean;
  table: Partial<DiningTable> | null;
  onOpenChange: (o: boolean) => void;
}) {
  const { zones, tables, actions } = useWorkspace();
  const editing = Boolean(table?.id);
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("4");
  const [shape, setShape] = useState<TableShape>("cuadrada");
  const [zoneId, setZoneId] = useState("");
  const [active, setActive] = useState(true);
  const [error, setError] = useState("");
  const [lastKey, setLastKey] = useState<string | null>(null);

  const key = open ? (table?.id ?? `new-${table?.zoneId ?? ""}`) : null;
  if (key !== lastKey) {
    setLastKey(key);
    if (open) {
      const zoneTables = tables.filter((t) => t.zoneId === table?.zoneId);
      setName(table?.name ?? `Mesa ${zoneTables.length + 1}`);
      setCapacity(String(table?.capacity ?? 4));
      setShape(table?.shape ?? "cuadrada");
      setZoneId(table?.zoneId ?? zones[0]?.id ?? "");
      setActive(table?.active ?? true);
      setError("");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cap = Number(capacity);
    if (!name.trim()) return setError("Indica un nombre");
    if (!Number.isInteger(cap) || cap < 1 || cap > 40)
      return setError("La capacidad debe estar entre 1 y 40");
    if (!zoneId) return setError("Elige una zona");
    await actions.saveTable({
      ...(table?.id ? { id: table.id } : {}),
      name: name.trim().slice(0, 30),
      capacity: cap,
      shape,
      zoneId,
      active,
    });
    toast.success(editing ? "Mesa actualizada" : "Mesa creada");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">
            {editing ? "Editar mesa" : "Nueva mesa"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nombre" htmlFor="t-name">
              <Input id="t-name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Capacidad" htmlFor="t-cap">
              <Input
                id="t-cap"
                type="number"
                min={1}
                max={40}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </Field>
            <Field label="Forma">
              <Select value={shape} onValueChange={(v) => setShape(v as TableShape)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SHAPE_LABEL).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Zona">
              <Select value={zoneId} onValueChange={setZoneId}>
                <SelectTrigger>
                  <SelectValue placeholder="Elige zona" />
                </SelectTrigger>
                <SelectContent>
                  {zones.map((z) => (
                    <SelectItem key={z.id} value={z.id}>
                      {z.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <label className="flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm">
            <span>
              Mesa activa
              <span className="block text-xs text-muted-foreground">
                Las mesas inactivas no se ofrecen al reservar.
              </span>
            </span>
            <Switch checked={active} onCheckedChange={setActive} />
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2 sm:justify-between">
            {editing && table?.id ? (
              <Button
                type="button"
                variant="ghost-destructive"
                onClick={async () => {
                  await actions.deleteTable(table.id as string);
                  toast("Mesa eliminada");
                  onOpenChange(false);
                }}
              >
                <Trash2 /> Eliminar
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cerrar
              </Button>
              <Button type="submit">{editing ? "Guardar" : "Crear mesa"}</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
