import type { WeeklySchedule } from "@/shared/schedule/weeklySchedule";

export type PointFields = { name: string; activity: string; address: string; phone: string; hours: string };
export type AdminUser = {
  uid: string;
  name: string;
  role: "user" | "company";
  admin: boolean;
  researcher: boolean;
  disabled: boolean;
  hasRecoveryEmail: boolean;
  point: (PointFields & { status: "pending" | "liberado" | "bloqueado" }) | null;
  createdAt: string | null;
  lastLogin: string | null;
};
export type UserPatch = Partial<{ name: string; role: AdminUser["role"]; point: Partial<PointFields> & { schedule?: WeeklySchedule; lat?: number; lng?: number }; admin: boolean; researcher: boolean; disabled: boolean; recoveryEmail: string | null }>;

export type UserFilter = "todas" | "ativas" | "desativadas" | "equipe";
export const USER_FILTERS: { id: UserFilter; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "ativas", label: "Ativas" },
  { id: "desativadas", label: "Desativadas" },
  { id: "equipe", label: "Equipe" },
];

/** Nível de acesso em palavras, do maior para o menor. */
export function accessLabel(u: AdminUser): string {
  const parts = [u.admin && "Administração", u.researcher && "Pesquisadora", u.role === "company" ? "Ponto de acolhimento" : !u.admin && !u.researcher && "Usuária"].filter(Boolean);
  return parts.join(" · ");
}

/** Só o que mudou vai para a API (e para o registro de auditoria). */
export function diffUser(before: AdminUser, after: { name: string; role: AdminUser["role"]; admin: boolean; researcher: boolean; point: PointFields | null; recoveryEmail: string }): UserPatch {
  const patch: UserPatch = {};
  if (after.name.trim() !== before.name) patch.name = after.name.trim();
  if (after.role !== before.role) patch.role = after.role;
  if (after.admin !== before.admin) patch.admin = after.admin;
  if (after.researcher !== before.researcher) patch.researcher = after.researcher;
  if (after.recoveryEmail.trim()) patch.recoveryEmail = after.recoveryEmail.trim();
  if (before.point && after.point) {
    const changed = (Object.keys(after.point) as (keyof PointFields)[]).filter((k) => after.point![k].trim() !== before.point![k]);
    if (changed.length) patch.point = Object.fromEntries(changed.map((k) => [k, after.point![k].trim()]));
  }
  return patch;
}
