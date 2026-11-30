import { Check, Info, Minus, Trash2, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { EmptyState } from "@/components/common/empty-state";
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
import { initials } from "@/lib/data/selectors";
import { ROLE_LABEL } from "@/lib/domain/labels";
import {
  manageableRoles,
  PERMISSION_LABEL,
  ROLE_PERMISSIONS,
  type Permission,
} from "@/lib/domain/rules";
import type { Role } from "@/lib/domain/types";

const ROLES: Role[] = ["propietario", "administrador", "empleado"];

const schema = z.string().trim().email("Correo no válido").max(160);

export function TeamManager() {
  const { team, actions, role: myRole } = useWorkspace();
  const assignable = manageableRoles(myRole);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("empleado");
  const [error, setError] = useState("");

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Correo no válido");
      return;
    }
    if (team.some((member) => member.email.toLowerCase() === parsed.data.toLowerCase())) {
      setError("Esta persona ya está en el equipo");
      return;
    }
    setError("");
    await actions.addMember(parsed.data, role);
    setEmail("");
    toast.success("Miembro añadido al equipo");
  }

  return (
    <div className="space-y-6">
      <section className="surface overflow-hidden">
        <div className="border-b p-6">
          <h2 className="font-medium">Equipo</h2>
          <p className="text-sm text-muted-foreground">
            Personas con acceso a este restaurante y su rol.
          </p>
          <div className="mt-4 flex gap-2 rounded-lg bg-pending-soft px-3 py-2.5 text-xs text-pending">
            <Info className="mt-0.5 size-4 shrink-0" />
            <p>
              La persona debe crear primero su cuenta en Piloto con este correo. Después podrás
              añadirla y asignarle un rol.
            </p>
          </div>
        </div>

        <form
          onSubmit={invite}
          className="grid gap-3 border-b bg-muted/30 p-6 md:grid-cols-[1fr_11rem_auto] md:items-start"
          noValidate
        >
          <Field label="Correo de una cuenta Piloto" htmlFor="e-email" error={error}>
            <Input
              id="e-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-card"
            />
          </Field>
          <Field label="Rol">
            <Select value={role} onValueChange={(v) => setRole(v as Role)}>
              <SelectTrigger className="bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {assignable.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Button type="submit" className="md:mt-[1.375rem]">
            <UserPlus /> Añadir
          </Button>
        </form>

        {team.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Aún no hay nadie en el equipo"
            description="Añade a propietarios, administradores y empleados."
            compact
          />
        ) : (
          <ul className="divide-y">
            {team.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-3 px-6 py-3.5">
                <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
                  {initials(member.email)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{member.email}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {member.lastSignInAt ? "Activo" : "Sin iniciar sesión"}
                  </p>
                </div>
                {assignable.includes(member.role) ? (
                  <>
                    <Select
                      value={member.role}
                      onValueChange={(v) => actions.setMemberRole(member.id, v as Role)}
                    >
                      <SelectTrigger className="h-8 w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {assignable.map((r) => (
                          <SelectItem key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      size="icon"
                      variant="ghost-destructive"
                      aria-label={`Quitar a ${member.email}`}
                      onClick={async () => {
                        await actions.removeMember(member.id);
                        toast("Miembro eliminado");
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </>
                ) : (
                  <span className="w-40 text-sm text-muted-foreground">
                    {ROLE_LABEL[member.role]}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="surface overflow-hidden">
        <div className="border-b p-6">
          <h2 className="font-medium">Permisos por rol</h2>
          <p className="text-sm text-muted-foreground">
            Qué puede hacer cada rol dentro del restaurante.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="eyebrow px-6 py-2.5 text-left">Permiso</th>
                {ROLES.map((r) => (
                  <th key={r} className="eyebrow px-3 py-2.5 text-center">
                    {ROLE_LABEL[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {(Object.keys(PERMISSION_LABEL) as Permission[]).map((p) => (
                <tr key={p}>
                  <td className="px-6 py-3">{PERMISSION_LABEL[p]}</td>
                  {ROLES.map((r) => (
                    <td key={r} className="px-3 py-3 text-center">
                      {ROLE_PERMISSIONS[r].includes(p) ? (
                        <Check className="mx-auto size-4 text-primary" aria-label="Sí" />
                      ) : (
                        <Minus
                          className="mx-auto size-4 text-muted-foreground/50"
                          aria-label="No"
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
