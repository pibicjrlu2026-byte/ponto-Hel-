import type { AdminPoint } from "@/features/admin/data/adminRepository";
import { ADHESION, hasPersonalData, HOURS, labelOf, SHOP_TYPES, STAFF, WOMEN_ON_STAFF, type Adhesion, type Hours, type Position, type ShopType, type Staff, type WomenOnStaff } from "@/features/fieldwork/domain/visit";
import { DocumentId } from "@/features/auth/domain/documentId";

// Cadastro único de ponto de acolhimento: administração e pesquisadora usam o
// mesmo formulário e a mesma lista (POST/GET /api/points?action=register|registry).

export type RegistryFilter = "todos" | "pendentes" | "aguardando" | "ativos" | "desativados";
export const REGISTRY_FILTERS: { id: RegistryFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "pendentes", label: "Pendentes" },
  { id: "aguardando", label: "Aguardando conta" },
  { id: "ativos", label: "Ativos" },
  { id: "desativados", label: "Desativados" },
];
export type RegistryScope = "mine" | "all";
export type RegistryStatus = "pending" | "liberado" | "bloqueado" | "validated" | "rejected";

export type RegistryItem = {
  id: string;
  kind: "point" | "visit";
  visitId: string | null;
  name: string;
  status: RegistryStatus;
  activity: string;
  address: string;
  hours: string;
  coordinates: { lat: number; lng: number } | null;
  createdAt: string | null;
  registeredBy: string;
  mine: boolean;
  /** null: a API não mostra contato de ponto que outra pessoa cadastrou. */
  contact: { cnpj: string | null; phone: string | null; email: string | null } | null;
  profile: { shopType: ShopType; staff: Staff; womenOnStaff: WomenOnStaff; adhesion: number; notes: string | null } | null;
  validatedBy: string | null;
  inviteCode: string | null;
};
export type RegistryPage = { items: RegistryItem[]; page: number; limit: number; total: number; pages: number; counts: Record<RegistryFilter, number> };

export type Slice = { id: string; label: string; count: number };
export type RegistryReport = { total: number; withoutProfile: number; types: Slice[]; hours: Slice[]; women: Slice[]; status: Slice[] };

export const STATUS_TEXT: Record<RegistryStatus, string> = {
  pending: "Pendente",
  validated: "Aguardando conta",
  rejected: "Dados não conferem",
  liberado: "Ativo",
  bloqueado: "Desativado",
};

/** Ponto com conta própria, no formato da conferência e da decisão. */
export const toAdminPoint = (i: RegistryItem): AdminPoint => ({
  id: i.id,
  cnpj: i.contact?.cnpj ?? null,
  name: i.name,
  activity: i.activity,
  address: i.address,
  phone: i.contact?.phone ?? "",
  hours: i.hours,
  lat: i.coordinates?.lat ?? 0,
  lng: i.coordinates?.lng ?? 0,
  status: i.status === "liberado" || i.status === "bloqueado" ? i.status : "pending",
  createdAt: i.createdAt ? new Date(i.createdAt) : null,
});

export type RegistrationForm = {
  name: string;
  shopType: ShopType | null;
  hours: Hours | null;
  staff: Staff | null;
  womenOnStaff: WomenOnStaff | null;
  adhesion: Adhesion | null;
  postalCode: string;
  street: string;
  number: string;
  district: string;
  city: string;
  state: string;
  phone: string;
  email: string;
  cnpj: string;
  notes: string;
};

/** Corpo enviado à API. O `id` nasce no aparelho: reenviar não duplica. */
export type Registration = {
  id: string;
  name: string;
  shopType: ShopType;
  hours: Hours;
  staff: Staff;
  womenOnStaff: WomenOnStaff;
  adhesion: Adhesion;
  address: { postalCode: string; street: string; number: string; district: string; city: string; state: string };
  phone: string;
  email: string;
  cnpj: string;
  notes: string;
  coordinates: { lat: number; lng: number } | null;
  accuracy: number | null;
  visitedAt: number;
  ownerUid?: string;
};
/** Guardado no aparelho. `problem`: a API recusou e só a pessoa pode corrigir. */
export type QueuedRegistration = Registration & { problem?: string };

export const emptyRegistration = (city: string, state: string): RegistrationForm => ({
  name: "", shopType: null, hours: null, staff: null, womenOnStaff: null, adhesion: null, postalCode: "", street: "", number: "", district: "", city, state, phone: "", email: "", cnpj: "", notes: "",
});

const digits = (v: string) => v.replace(/\D/g, "");
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Primeiro problema do formulário, na ordem em que os campos aparecem. */
export function registrationProblem(f: RegistrationForm): string | null {
  if (!f.name.trim()) return "Informe o nome do ponto de acolhimento.";
  if (!f.shopType) return "Escolha o tipo de comércio.";
  if (f.postalCode.trim() && digits(f.postalCode).length !== 8) return "Confira o CEP.";
  if (!f.street.trim()) return "Informe a rua.";
  if (!f.district.trim()) return "Informe o bairro.";
  if (!f.city.trim()) return "Informe a cidade.";
  if (!/^[A-Za-z]{2}$/.test(f.state.trim())) return "Informe a UF com duas letras.";
  if (f.phone.trim() && ![10, 11].includes(digits(f.phone).length)) return "Confira o telefone com DDD.";
  if (f.email.trim() && !EMAIL.test(f.email.trim())) return "Confira o e-mail.";
  if (f.cnpj.trim() && !DocumentId.parse(f.cnpj, ["cnpj"])) return "Confira o CNPJ.";
  if (!f.hours) return "Escolha o horário de funcionamento.";
  if (!f.staff) return "Escolha quantas pessoas trabalham lá.";
  if (!f.womenOnStaff) return "Informe se há mulheres na equipe.";
  if (!f.adhesion) return "Escolha o potencial de adesão.";
  if (hasPersonalData(f.notes)) return "Não anote CPF nem telefone pessoal nas observações.";
  return null;
}

/** Monta o envio. Chame depois de registrationProblem. */
export function toRegistration(id: string, f: RegistrationForm, position: Position | null, now: number, ownerUid?: string): Registration {
  if (!f.shopType || !f.hours || !f.staff || !f.womenOnStaff || !f.adhesion) throw new Error("Formulário incompleto");
  return {
    id,
    name: f.name.trim(),
    shopType: f.shopType,
    hours: f.hours,
    staff: f.staff,
    womenOnStaff: f.womenOnStaff,
    adhesion: f.adhesion,
    address: { postalCode: f.postalCode.trim(), street: f.street.trim(), number: f.number.trim(), district: f.district.trim(), city: f.city.trim(), state: f.state.trim().toUpperCase() },
    phone: f.phone.trim(),
    email: f.email.trim().toLowerCase(),
    cnpj: digits(f.cnpj),
    notes: f.notes.trim(),
    coordinates: position ? { lat: position.latitude, lng: position.longitude } : null,
    accuracy: position?.accuracy ?? null,
    visitedAt: now,
    ...(ownerUid ? { ownerUid } : {}),
  };
}

/** Volta um cadastro recusado para o formulário, para corrigir. */
export const fromRegistration = (r: Registration): RegistrationForm => ({
  name: r.name, shopType: r.shopType, hours: r.hours, staff: r.staff, womenOnStaff: r.womenOnStaff, adhesion: r.adhesion, ...r.address, phone: r.phone, email: r.email, cnpj: r.cnpj, notes: r.notes,
});

export type SummaryRow = { label: string; value: string };

/** O que a pessoa confere antes de enviar. */
export function registrationSummary(f: RegistrationForm, position: Position | null, ownerName: string | null): SummaryRow[] {
  const rows: [string, string][] = [
    ["Ponto", f.name.trim()],
    ["Tipo", f.shopType ? labelOf(SHOP_TYPES, f.shopType) : ""],
    ["Endereço", [f.street, f.number, f.district, `${f.city}/${f.state.toUpperCase()}`].map((s) => s.trim()).filter(Boolean).join(", ")],
    ["Localização", position ? "Marcada pelo GPS" : "Pelo endereço"],
    ["Telefone", f.phone.trim()],
    ["E-mail", f.email.trim()],
    ["CNPJ", f.cnpj.trim()],
    ["Horário", f.hours ? labelOf(HOURS, f.hours) : ""],
    ["Pessoas na equipe", f.staff ? labelOf(STAFF, f.staff) : ""],
    ["Mulheres na equipe", f.womenOnStaff ? labelOf(WOMEN_ON_STAFF, f.womenOnStaff) : ""],
    ["Potencial de adesão", f.adhesion ? labelOf(ADHESION, f.adhesion) : ""],
    ["Conta responsável", ownerName ?? ""],
    ["Observações", f.notes.trim()],
  ];
  return rows.filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}
