import { is24h, normalizeSchedule, scheduleProblem, scheduleToHours, type WeeklySchedule } from "@/shared/schedule/weeklySchedule";
import type { AdminPoint } from "@/features/admin/data/adminRepository";
import { ADHESION, hasPersonalData, labelOf, SHOP_TYPES, STAFF, WOMEN_ON_STAFF, type Adhesion, type Hours, type Position, type ShopType, type Staff, type WomenOnStaff } from "@/features/fieldwork/domain/visit";
import { DocumentId } from "@/features/auth/domain/documentId";

// Cadastro único de ponto de acolhimento: administração e pesquisadora usam o
// mesmo formulário e a mesma lista (POST/GET /api/points?action=register|registry).

export type RegistryFilter = "todos" | "pendentes" | "aguardando" | "ativos" | "desativados";
export const REGISTRY_FILTERS: { id: RegistryFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "pendentes", label: "Pendentes" },
  { id: "aguardando", label: "Aguardando conta" },
  { id: "ativos", label: "Aprovados" },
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
  schedule: WeeklySchedule | null;
  /** Quadro de funcionários informado pelo próprio ponto. */
  employeeCountRange?: Staff | null;
  coordinates: { lat: number; lng: number } | null;
  createdAt: string | null;
  registeredBy: string;
  mine: boolean;
  /** null: a API não mostra contato de ponto que outra pessoa cadastrou. */
  contact: { cnpj: string | null; phone: string | null; email: string | null } | null;
  profile: { shopType: ShopType; staff: Staff; womenOnStaff: WomenOnStaff; adhesion: number; notes: string | null } | null;
  validatedBy: string | null;
  /** Aprovado sem formação válida não aparece no mapa nem recebe alertas. */
  onMap: boolean;
  /** Por que a administração recusou os dados; só quem cadastrou e a administração veem. */
  rejectReason: string | null;
  /** Estava bloqueado, corrigiu os dados e pediu nova análise. */
  resubmitted: boolean;
  /** Edição esperando a revisão (só a administração recebe); o mapa ainda mostra os dados antigos. */
  edit: PendingEdit | null;
};
export type PendingEdit = {
  requestedAt: number;
  changes: Partial<{ name: string; activity: string; address: string; phone: string; hours: string; schedule: WeeklySchedule | null; employeeCountRange: Staff | null; lat: number; lng: number }>;
};
export type RegistryPage = { items: RegistryItem[]; page: number; limit: number; total: number; pages: number; counts: Record<RegistryFilter, number> };

export type Slice = { id: string; label: string; count: number };
export type RegistryReport = { total: number; withoutProfile: number; types: Slice[]; hours: Slice[]; women: Slice[]; status: Slice[]; staff: Slice[]; adhesion: Slice[]; origin: Slice[]; neighborhoods: Slice[]; timeline: Slice[] };

export const STATUS_TEXT: Record<RegistryStatus, string> = {
  pending: "Pendente",
  validated: "Aguardando conta",
  rejected: "Dados não conferem",
  liberado: "Ativo",
  bloqueado: "Desativado",
};

/** A situação de verdade: aprovado sem formação ainda não é um ponto ativo. */
export function statusOf(i: Pick<RegistryItem, "status" | "onMap" | "resubmitted"> & Partial<Pick<RegistryItem, "edit" | "coordinates">>): { text: string; tone: "warning" | "info" | "danger" | "success" } {
  if (i.status === "liberado" && i.edit) return { text: "Edição para revisar", tone: "warning" };
  if (i.status === "liberado" && i.coordinates === null) return { text: "Aprovado, falta a localização", tone: "warning" };
  if (i.status === "liberado") return i.onMap ? { text: "Ativo no mapa", tone: "success" } : { text: "Aprovado, falta a formação", tone: "warning" };
  if (i.status === "pending") return { text: i.resubmitted ? "Corrigido, analisar de novo" : STATUS_TEXT.pending, tone: "warning" };
  return { text: STATUS_TEXT[i.status], tone: i.status === "validated" ? "info" : "danger" };
}

/** De onde vem o registro: só o ponto da base pode ser editado. */
export const originOf = (i: Pick<RegistryItem, "kind">) => (i.kind === "point" ? "Ponto cadastrado na base" : "Local mapeado pela equipe, ainda sem ponto na base");

const place = (lat?: number, lng?: number) => (lat !== undefined && lng !== undefined ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : "");

/** O que muda com a edição, campo a campo: o que está no mapa e o que passaria a valer. */
export function editRows(i: RegistryItem, { changes: c }: PendingEdit): { label: string; before: string; after: string }[] {
  const row = (label: string, before: string | null | undefined, after: string | null | undefined) => ({ label, before: before || "não informado", after: after || "não informado" });
  const staff = (v: Staff | null | undefined) => (v ? labelOf(STAFF, v) : null);
  return [
    ...(c.name !== undefined ? [row("Nome", i.name, c.name)] : []),
    ...(c.activity !== undefined ? [row("Atividade", i.activity, c.activity)] : []),
    ...(c.address !== undefined ? [row("Endereço", i.address, c.address)] : []),
    ...(c.lat !== undefined ? [row("Posição no mapa", place(i.coordinates?.lat, i.coordinates?.lng), place(c.lat, c.lng))] : []),
    ...(c.phone !== undefined ? [row("Telefone", i.contact?.phone, c.phone)] : []),
    ...(c.hours !== undefined ? [row("Horário", i.hours, c.hours)] : []),
    ...(c.employeeCountRange !== undefined ? [row("Equipe", staff(i.employeeCountRange), staff(c.employeeCountRange))] : []),
  ];
}

/** Aceita vírgula ou ponto; null se uma das duas faltar ou estiver fora do globo. */
export function parseCoordinates(latitude: string, longitude: string): { lat: number; lng: number } | null {
  const [lat, lng] = [latitude, longitude].map((v) => (v.trim() ? Number(v.trim().replace(",", ".")) : NaN)) as [number, number];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

/** Ponto com conta própria, no formato da conferência e da decisão. */
export const toAdminPoint = (i: RegistryItem): AdminPoint => ({
  id: i.id,
  cnpj: i.contact?.cnpj ?? null,
  name: i.name,
  activity: i.activity,
  address: i.address,
  phone: i.contact?.phone ?? "",
  hours: i.hours,
  lat: i.coordinates?.lat ?? null,
  lng: i.coordinates?.lng ?? null,
  status: i.status === "liberado" || i.status === "bloqueado" ? i.status : "pending",
  createdAt: i.createdAt ? new Date(i.createdAt) : null,
});

export type RegistrationForm = {
  name: string;
  shopType: ShopType | null;
  schedule: WeeklySchedule;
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
  /** Ausente quando ninguém informou os dias (e nos cadastros guardados por versões antigas). */
  schedule?: WeeklySchedule;
  hoursText?: string;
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
};
/** Guardado no aparelho. `problem`: a API recusou e só a pessoa pode corrigir. */
export type QueuedRegistration = Registration & { problem?: string };

export const emptyRegistration = (city: string, state: string): RegistrationForm => ({
  name: "", shopType: null, schedule: [], staff: null, womenOnStaff: null, adhesion: null, postalCode: "", street: "", number: "", district: "", city, state, phone: "", email: "", cnpj: "", notes: "",
});

const digits = (v: string) => v.replace(/\D/g, "");
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** O que confere cada etapa do cadastro, na ordem das telas. */
export const STEP_PROBLEMS: readonly ((f: RegistrationForm) => string | null)[] = [
  (f) => {
    if (!f.name.trim()) return "Informe o nome do ponto de acolhimento.";
    if (!f.shopType) return "Escolha o tipo de comércio.";
    return f.cnpj.trim() && !DocumentId.parse(f.cnpj, ["cnpj"]) ? "Confira o CNPJ." : null;
  },
  (f) => {
    if (f.postalCode.trim() && digits(f.postalCode).length !== 8) return "Confira o CEP.";
    if (!f.street.trim()) return "Informe a rua.";
    if (!f.district.trim()) return "Informe o bairro.";
    if (!f.city.trim()) return "Informe a cidade.";
    return /^[A-Za-z]{2}$/.test(f.state.trim()) ? null : "Informe a UF com duas letras.";
  },
  (f) => {
    if (f.phone.trim() && ![10, 11].includes(digits(f.phone).length)) return "Confira o telefone com DDD.";
    return f.email.trim() && !EMAIL.test(f.email.trim()) ? "Confira o e-mail." : null;
  },
  (f) => scheduleProblem(f.schedule),
  (f) => {
    if (!f.staff) return "Escolha quantas pessoas trabalham lá.";
    if (!f.womenOnStaff) return "Informe se há mulheres na equipe.";
    if (!f.adhesion) return "Escolha o potencial de adesão.";
    return hasPersonalData(f.notes) ? "Não anote CPF nem telefone pessoal nas observações." : null;
  },
];

/** Primeiro problema do formulário inteiro. */
export function registrationProblem(f: RegistrationForm): string | null {
  for (const problem of STEP_PROBLEMS) {
    const found = problem(f);
    if (found) return found;
  }
  return null;
}

/** Faixa dos relatórios, a mesma conta da API. */
function hoursOf(schedule: WeeklySchedule): Hours {
  if (schedule.every(is24h)) return "24h";
  return schedule.some((g) => g.close >= "20:00" || g.close <= g.open) ? "estendido" : "comercial";
}

/** Monta o envio. Chame depois de registrationProblem. */
export function toRegistration(id: string, f: RegistrationForm, position: Position | null, now: number): Registration {
  if (!f.shopType || !f.staff || !f.womenOnStaff || !f.adhesion) throw new Error("Formulário incompleto");
  const schedule = normalizeSchedule(f.schedule);
  return {
    id,
    name: f.name.trim(),
    shopType: f.shopType,
    hours: schedule.length ? hoursOf(schedule) : "nao_sei",
    ...(schedule.length ? { schedule, hoursText: scheduleToHours(schedule) } : {}),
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
  };
}

/** Volta um cadastro recusado para o formulário, para corrigir. */
export const fromRegistration = (r: Registration): RegistrationForm => ({
  name: r.name, shopType: r.shopType, schedule: r.schedule ?? [], staff: r.staff, womenOnStaff: r.womenOnStaff, adhesion: r.adhesion, ...r.address, phone: r.phone, email: r.email, cnpj: r.cnpj, notes: r.notes,
});

export type SummaryRow = { label: string; value: string };

/** O que a pessoa confere antes de enviar. */
export function registrationSummary(f: RegistrationForm, position: Position | null): SummaryRow[] {
  const rows: [string, string][] = [
    ["Ponto", f.name.trim()],
    ["Tipo", f.shopType ? labelOf(SHOP_TYPES, f.shopType) : ""],
    ["Endereço", [f.street, f.number, f.district, `${f.city}/${f.state.toUpperCase()}`].map((s) => s.trim()).filter(Boolean).join(", ")],
    ["Localização", position ? "Marcada pelo GPS" : "Pelo endereço"],
    ["Telefone", f.phone.trim()],
    ["E-mail", f.email.trim()],
    ["CNPJ", f.cnpj.trim()],
    ["Horário", scheduleToHours(normalizeSchedule(f.schedule)) || "Não informado"],
    ["Pessoas na equipe", f.staff ? labelOf(STAFF, f.staff) : ""],
    ["Mulheres na equipe", f.womenOnStaff ? labelOf(WOMEN_ON_STAFF, f.womenOnStaff) : ""],
    ["Potencial de adesão", f.adhesion ? labelOf(ADHESION, f.adhesion) : ""],
    ["Observações", f.notes.trim()],
  ];
  return rows.filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}
