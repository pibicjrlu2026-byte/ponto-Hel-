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
export type UserPatch = Partial<{ name: string; role: AdminUser["role"]; point: Partial<PointFields>; admin: boolean; researcher: boolean; disabled: boolean; recoveryEmail: string | null }>;

export type UserFilter = "todas" | "usuarias" | "estabelecimentos" | "equipe" | "desativadas";
export const USER_FILTERS: { id: UserFilter; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "usuarias", label: "Usuárias" },
  { id: "estabelecimentos", label: "Estabelecimentos" },
  { id: "equipe", label: "Equipe" },
  { id: "desativadas", label: "Desativadas" },
];

const MATCH: Record<UserFilter, (u: AdminUser) => boolean> = {
  todas: () => true,
  usuarias: (u) => u.role === "user" && !u.admin && !u.researcher,
  estabelecimentos: (u) => u.role === "company",
  equipe: (u) => u.admin || u.researcher,
  desativadas: (u) => u.disabled,
};

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function filterUsers(list: AdminUser[], filter: UserFilter, search: string): AdminUser[] {
  const q = fold(search.trim());
  return list.filter((u) => MATCH[filter](u) && (!q || fold(`${u.name} ${u.point?.name ?? ""}`).includes(q)));
}

export const countUsers = (list: AdminUser[]) => Object.fromEntries(USER_FILTERS.map((f) => [f.id, list.filter(MATCH[f.id]).length])) as Record<UserFilter, number>;

/** Nível de acesso em palavras, do maior para o menor. */
export function accessLabel(u: AdminUser): string {
  const parts = [u.admin && "Administração", u.researcher && "Pesquisadora", u.role === "company" ? "Estabelecimento" : !u.admin && !u.researcher && "Usuária"].filter(Boolean);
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

/** Código da equipe: 8 a 32 letras/números (traços e espaços não contam), com letra e número. */
export function teamCodeProblem(code: string): string | null {
  const n = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (n.length < 8 || n.length > 32) return "Use de 8 a 32 letras e números.";
  if (!/[A-Z]/.test(n) || !/[0-9]/.test(n)) return "Misture letras e números.";
  return null;
}
