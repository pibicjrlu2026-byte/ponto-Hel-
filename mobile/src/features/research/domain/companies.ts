import type { AdminPoint } from "@/features/admin/data/adminRepository";

/** Estabelecimento no painel de auditoria: cadastro + CNPJ (só a equipe vê). */
export type Company = AdminPoint & { cnpj: string | null };

export type CompanyFilter = "todos" | "pendentes" | "ativos" | "bloqueados";
export const COMPANY_FILTERS: { id: CompanyFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "pendentes", label: "Pendentes" },
  { id: "ativos", label: "Ativos" },
  { id: "bloqueados", label: "Desativados" },
];

const STATUS_OF: Record<Exclude<CompanyFilter, "todos">, Company["status"]> = { pendentes: "pending", ativos: "liberado", bloqueados: "bloqueado" };

const digits = (s: string) => s.replace(/\D/g, "");
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Busca por nome (sem acento nem caixa) ou por CNPJ (só números), e filtro por situação. */
export function filterCompanies(list: readonly Company[], filter: CompanyFilter, search: string): Company[] {
  const q = search.trim();
  const qDigits = digits(q);
  return list.filter((c) => {
    if (filter !== "todos" && c.status !== STATUS_OF[filter]) return false;
    if (!q) return true;
    if (plain(c.name).includes(plain(q))) return true;
    return qDigits.length >= 3 && c.cnpj !== null && digits(c.cnpj).includes(qDigits);
  });
}

export function countCompanies(list: readonly Company[]): Record<CompanyFilter, number> {
  return {
    todos: list.length,
    pendentes: list.filter((c) => c.status === "pending").length,
    ativos: list.filter((c) => c.status === "liberado").length,
    bloqueados: list.filter((c) => c.status === "bloqueado").length,
  };
}

export const formatCnpj = (d: string) => digits(d).replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

export const STATUS_BADGE: Record<Company["status"], string> = { pending: "Pendente", liberado: "Selo ativo", bloqueado: "Desativado" };
