import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CalendarPlus, Mail, Pencil, Phone, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { CustomerDialog } from "@/components/customers/customer-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { Page, WorkspaceGate } from "@/components/layout/page";
import { ReservationDialog } from "@/components/reservations/reservation-dialog";
import { ReservationRow } from "@/components/reservations/reservation-row";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/lib/data/piloto-store";
import { byTime, indexById, initials, tableLabel } from "@/lib/data/selectors";
import { formatShortDate } from "@/lib/domain/dates";
import type { Reservation } from "@/lib/domain/types";

export const Route = createFileRoute("/_authenticated/clientes/$clienteId")({
  head: () => ({
    meta: [
      { title: "Ficha de cliente — Atendia" },
      { name: "description", content: "Contacto, historial de reservas y notas del cliente." },
      { property: "og:title", content: "Ficha de cliente — Atendia" },
      {
        property: "og:description",
        content: "Historial y preferencias de un cliente del restaurante.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <WorkspaceGate>
      <ClienteDetail />
    </WorkspaceGate>
  ),
});

function ClienteDetail() {
  const { clienteId } = Route.useParams();
  const { customers, reservations, tables, zones, actions } = useWorkspace();
  const navigate = useNavigate();
  const customer = customers.find((c) => c.id === clienteId);
  const [editOpen, setEditOpen] = useState(false);
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [resDialog, setResDialog] = useState<{ open: boolean; reservation: Reservation | null }>({
    open: false,
    reservation: null,
  });

  useEffect(() => setNotes(customer?.notes ?? ""), [customer?.notes]);

  const tableMap = useMemo(() => indexById(tables), [tables]);
  const zoneMap = useMemo(() => indexById(zones), [zones]);
  const history = reservations
    .filter((r) => r.customerId === clienteId)
    .sort(byTime)
    .reverse();

  if (!customer) {
    return (
      <Page>
        <EmptyState
          icon={ArrowLeft}
          title="Cliente no encontrado"
          description="Puede que se haya eliminado."
          action={
            <Button variant="outline" asChild>
              <Link to="/clientes">Volver a clientes</Link>
            </Button>
          }
        />
      </Page>
    );
  }

  const visits = history.filter((r) => r.status === "completada" || r.status === "sentada").length;
  const cancelled = history.filter(
    (r) => r.status === "cancelada" || r.status === "no_presentada",
  ).length;
  const guests = history
    .filter((r) => r.status === "completada" || r.status === "sentada")
    .reduce((s, r) => s + r.partySize, 0);

  return (
    <Page>
      <Link
        to="/clientes"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Clientes
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <aside className="space-y-6">
          <section className="surface p-6">
            <div className="flex items-start justify-between">
              <span className="flex size-16 items-center justify-center rounded-full bg-primary font-display text-2xl text-primary-foreground">
                {initials(customer.name)}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Editar cliente"
                onClick={() => setEditOpen(true)}
              >
                <Pencil />
              </Button>
            </div>
            <h1 className="mt-4 font-display text-4xl leading-tight">{customer.name}</h1>
            <p className="text-xs text-muted-foreground">
              Cliente desde {formatShortDate(customer.createdAt.slice(0, 10))}
            </p>
            <ul className="mt-5 space-y-2 text-sm">
              <li className="flex items-center gap-2">
                <Phone className="size-4 text-muted-foreground" />
                <a href={`tel:${customer.phone}`} className="font-mono tabular hover:text-primary">
                  {customer.phone}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="size-4 text-muted-foreground" />
                {customer.email ? (
                  <a href={`mailto:${customer.email}`} className="truncate hover:text-primary">
                    {customer.email}
                  </a>
                ) : (
                  <span className="text-muted-foreground">Sin correo</span>
                )}
              </li>
            </ul>
            <dl className="mt-6 grid grid-cols-3 divide-x border-t pt-5 text-center">
              {[
                ["Visitas", visits],
                ["Comensales", guests],
                ["Cancel.", cancelled],
              ].map(([k, v]) => (
                <div key={k}>
                  <dd className="font-figure text-3xl">{v}</dd>
                  <dt className="text-[0.7rem] text-muted-foreground">{k}</dt>
                </div>
              ))}
            </dl>
          </section>

          <section className="surface p-6">
            <p className="eyebrow mb-3">Notas</p>
            <Textarea
              rows={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Alergias, preferencias, ocasiones especiales…"
              className="bg-background"
            />
            {notes !== customer.notes && (
              <Button
                size="sm"
                className="mt-3"
                onClick={async () => {
                  await actions.saveCustomer({ ...customer, notes: notes.slice(0, 2000) });
                  toast.success("Notas guardadas");
                }}
              >
                Guardar notas
              </Button>
            )}
          </section>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost-destructive" size="sm">
                <Trash2 /> Eliminar cliente
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Eliminar a {customer.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Se borrará la ficha y todas sus reservas ({history.length}). Esta acción no se
                  puede deshacer.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={async () => {
                    await actions.deleteCustomer(customer.id);
                    toast("Cliente eliminado");
                    navigate({ to: "/clientes" });
                  }}
                >
                  Eliminar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </aside>

        <section className="surface overflow-hidden self-start">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="font-medium">Historial de reservas</h2>
              <p className="text-xs text-muted-foreground">{history.length} en total</p>
            </div>
            <Button size="sm" onClick={() => setResDialog({ open: true, reservation: null })}>
              <CalendarPlus /> Nueva reserva
            </Button>
          </div>
          {history.length === 0 ? (
            <EmptyState icon={CalendarPlus} title="Sin reservas todavía" compact />
          ) : (
            <div className="divide-y">
              {history.map((r) => (
                <ReservationRow
                  key={r.id}
                  reservation={r}
                  customer={formatShortDate(r.date)}
                  table={`${r.partySize} pax · ${tableLabel(r.tableId, tableMap, zoneMap)}`}
                  onClick={() => setResDialog({ open: true, reservation: r })}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <CustomerDialog open={editOpen} onOpenChange={setEditOpen} customer={customer} />
      <ReservationDialog
        open={resDialog.open}
        reservation={resDialog.reservation}
        defaults={{ customerId: customer.id }}
        onOpenChange={(open) => setResDialog((d) => ({ ...d, open }))}
      />
    </Page>
  );
}
