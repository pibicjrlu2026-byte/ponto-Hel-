import type { Clock } from "../../shared/clock.js";
import { monthKey } from "../../shared/territory/zonedTime.js";
import { HttpError } from "../../shared/http/httpError.js";
import { parseSchedule, type ScheduleGroup } from "../points/point.js";
import type { PointEdit } from "../accreditation/pointEdit.js";
import { isValidCnpj } from "../authentication/documentId.js";
import { CompanyAdminError } from "../companyAdmin/companyUseCases.js";
import type { CompanyAddress, Coordinates } from "../companyAdmin/contracts.js";

/**
 * Cadastro único de ponto de acolhimento: admin e pesquisadora usam o mesmo
 * formulário e a mesma lista. Só admin valida; a pesquisadora só vê os dados de
 * contato (CNPJ, telefone, e-mail) dos pontos que ela mesma cadastrou.
 */
export const SHOP_TYPES = { mercadinho: "Mercadinho", farmacia: "Farmácia", padaria: "Padaria", salao: "Salão de beleza", lanchonete: "Lanchonete ou bar", loja: "Loja", servico: "Serviço", outro: "Outro" } as const;
export const HOURS = { comercial: "Horário comercial", estendido: "Até a noite", "24h": "24 horas", nao_sei: "Não sei" } as const;
const STAFF = ["1", "2a5", "6mais"] as const;
const WOMEN = ["sim", "nao", "nao_sei"] as const;

export type ShopType = keyof typeof SHOP_TYPES;
export type HoursType = keyof typeof HOURS;
export type Staff = (typeof STAFF)[number];
export type Women = (typeof WOMEN)[number];
export type VisitStatus = "pending" | "validated" | "rejected";
export type PointStatus = "pending" | "liberado" | "bloqueado";

export type Registration = {
  id: string;
  name: string;
  shopType: ShopType;
  /** Faixa usada nos relatórios; com `schedule`, sai dele. */
  hours: HoursType;
  schedule: ScheduleGroup[] | null;
  /** "Seg a Sex 8h às 18h", gerado pelo app a partir de `schedule`. */
  hoursText: string | null;
  staff: Staff;
  womenOnStaff: Women;
  adhesion: number;
  address: string;
  neighborhood: string | null;
  phone: string | null;
  email: string | null;
  cnpj: string | null;
  notes: string | null;
  coordinates: Coordinates | null;
  accuracy: number | null;
  visitedAt: number;
};
export type VisitRecord = Registration & { createdBy: string; createdByName: string; createdAt: number; status: VisitStatus; /** Por que os dados não conferem (só em recusados). */ rejectReason?: string | null; validatedByName: string | null; validatedAt: number | null; pointUid: string | null; inviteCode: string | null };
export type PointRecord = { id: string; name: string; activity: string; address: string; phone: string | null; hours: string; schedule: ScheduleGroup[] | null; cnpj: string | null; coordinates: Coordinates | null; status: PointStatus; /** Aprovado e com a formação valendo: só assim aparece no mapa. */ onMap?: boolean; employeeCountRange?: Staff | null; /** Bloqueado que corrigiu os dados e pediu nova análise. */ resubmitted?: boolean; /** Aprovado que pediu para mudar os dados. */ edit?: PointEdit | null; createdAt: number | null };

export interface RegistryStore {
  personName(uid: string): Promise<string | null>;
  points(): Promise<PointRecord[]>;
  visits(): Promise<VisitRecord[]>;
  /** "exists" = mesma chave e mesma autora (reenvio); "conflict" = a chave é de outra pessoa. */
  create(visit: Registration, by: { uid: string; name: string }, at: number, territory: string | null, pointUid: string | null): Promise<"created" | "exists" | "conflict">;
  existing(id: string): Promise<{ createdBy: string } | null>;
  /** Recusado por engano ainda pode ser validado depois; o resto só se decide uma vez. */
  decideVisit(id: string, approved: boolean, by: { uid: string; name: string }, at: number, reason: string | null): Promise<"done" | "not_found" | "already_decided">;
}
export interface RegistryAccess {
  isAdmin(uid: string): Promise<boolean>;
  isStaff(uid: string): Promise<boolean>;
}
type OwnerPointCreator = { execute(raw: unknown): Promise<void> };
type Locator = { execute(raw: unknown): Promise<Coordinates | null> };

export type RegistryStatus = PointStatus | VisitStatus;
export type RegistryItem = {
  id: string;
  kind: "point" | "visit";
  visitId: string | null;
  name: string;
  status: RegistryStatus;
  activity: string;
  address: string;
  hours: string;
  schedule: ScheduleGroup[] | null;
  coordinates: Coordinates | null;
  createdAt: string | null;
  registeredBy: string;
  mine: boolean;
  /** Dados de contato e observações: null quando quem pede não pode ver. */
  contact: { cnpj: string | null; phone: string | null; email: string | null } | null;
  profile: { shopType: ShopType; staff: Staff; womenOnStaff: Women; adhesion: number; notes: string | null } | null;
  validatedBy: string | null;
  inviteCode: string | null;
  /** Ponto aprovado sem formação válida não aparece no mapa nem recebe alertas. */
  onMap: boolean;
  /** Quadro de funcionários informado pelo próprio ponto. */
  employeeCountRange: Staff | null;
  rejectReason: string | null;
  resubmitted: boolean;
  /** Edição esperando a revisão; o mapa ainda mostra os dados antigos. Só a administração recebe. */
  edit: PointEdit | null;
};
export type RegistryFilter = "todos" | "pendentes" | "aguardando" | "ativos" | "desativados";
export type RegistryPage = { items: RegistryItem[]; page: number; limit: number; total: number; pages: number; counts: Record<RegistryFilter, number> };

const FILTERS: Record<RegistryFilter, readonly RegistryStatus[] | null> = {
  todos: null,
  pendentes: ["pending"],
  aguardando: ["validated"],
  ativos: ["liberado"],
  desativados: ["bloqueado", "rejected"],
};
/** Edição esperando revisão também é pendência, sem deixar de ser ponto aprovado. */
const inFilter = (i: RegistryItem, f: RegistryFilter) => !FILTERS[f] || FILTERS[f]!.includes(i.status) || (f === "pendentes" && i.edit !== null);
const SELF_REGISTERED = "O próprio ponto";
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CPF_OR_PHONE = /\d{3}\.?\d{3}\.?\d{3}-?\d{2}|(\d[\s().-]?){8,}/;
const DAY = 86_400_000;

const digits = (v: string) => v.replace(/\D/g, "");
export const fold = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const invalid = (message: string): never => {
  throw new HttpError(422, message);
};
function text(v: unknown, max: number, label: string): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string" || v.trim().length > max) return invalid(`Confira: ${label}`);
  return v.trim() || null;
}
function choice<T extends string>(v: unknown, options: readonly T[], label: string): T {
  return typeof v === "string" && (options as readonly string[]).includes(v) ? (v as T) : invalid(`Escolha: ${label}`);
}

const NIGHT = "20:00";
/** Faixa do relatório: o dia todo, até a noite (fecha às 20h ou depois) ou comercial. */
export function hoursTypeOf(schedule: readonly ScheduleGroup[]): HoursType {
  if (schedule.every((g) => g.open === "00:00" && g.close === "24:00")) return "24h";
  return schedule.some((g) => g.close >= NIGHT || g.close <= g.open) ? "estendido" : "comercial";
}

/** Dois períodos no mesmo dia só valem separados (fecha para o almoço). */
function hasOverlap(schedule: readonly ScheduleGroup[]): boolean {
  return [0, 1, 2, 3, 4, 5, 6].some((day) => {
    const ranges = schedule.filter((g) => g.days.includes(day)).map((g) => ({ open: g.open, close: g.close > g.open ? g.close : "24:00" })).sort((a, b) => a.open.localeCompare(b.open));
    return ranges.some((r, i) => i > 0 && r.open < ranges[i - 1]!.close);
  });
}

/** Sem dias escolhidos, o horário fica como "não sei"; fora do formato é recusado. */
function parseHours(v: Record<string, unknown>): Pick<Registration, "hours" | "schedule" | "hoursText"> {
  if (v.schedule === undefined || v.schedule === null) return { hours: choice(v.hours, Object.keys(HOURS) as HoursType[], "horário de funcionamento"), schedule: null, hoursText: null };
  const schedule = parseSchedule(v.schedule);
  if (!schedule || hasOverlap(schedule)) return invalid("Confira o horário de funcionamento");
  return { hours: hoursTypeOf(schedule), schedule, hoursText: text(v.hoursText, 80, "horário de funcionamento") };
}

export function parseRegistration(raw: unknown, now: number): { data: Registration; address: CompanyAddress; ownerUid: string | null } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return invalid("Cadastro fora do formato esperado");
  const v = raw as Record<string, unknown>;
  if (typeof v.id !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(v.id)) return invalid("Chave do cadastro inválida");
  const name = text(v.name, 80, "nome do ponto") ?? invalid("Informe o nome do ponto de acolhimento");
  const a = (v.address && typeof v.address === "object" ? v.address : {}) as Record<string, unknown>;
  const address: CompanyAddress = {
    postalCode: text(a.postalCode, 9, "CEP") ?? "",
    street: text(a.street, 70, "rua") ?? invalid("Informe a rua"),
    number: text(a.number, 10, "número") ?? "",
    district: text(a.district, 40, "bairro") ?? invalid("Informe o bairro"),
    city: text(a.city, 40, "cidade") ?? invalid("Informe a cidade"),
    state: (text(a.state, 2, "UF") ?? "").toUpperCase(),
  };
  if (!/^[A-Z]{2}$/.test(address.state)) invalid("Informe a UF com duas letras");
  const email = text(v.email, 120, "e-mail")?.toLowerCase() ?? null;
  if (email && !EMAIL.test(email)) invalid("Confira o e-mail");
  const cnpj = digits(text(v.cnpj, 20, "CNPJ") ?? "") || null;
  if (cnpj && !isValidCnpj(cnpj)) invalid("Confira o CNPJ");
  const notes = text(v.notes, 500, "observações");
  if (notes && CPF_OR_PHONE.test(notes)) invalid("Não anote CPF nem telefone pessoal nas observações");
  const adhesion = Number(v.adhesion);
  if (!Number.isInteger(adhesion) || adhesion < 1 || adhesion > 5) invalid("Escolha: potencial de adesão");
  const c = v.coordinates as Record<string, unknown> | null | undefined;
  const coordinates = c && typeof c === "object" ? { lat: Number(c.lat), lng: Number(c.lng) } : null;
  if (coordinates && !(Math.abs(coordinates.lat) <= 90 && Math.abs(coordinates.lng) <= 180)) invalid("Confira a localização");
  const accuracy = typeof v.accuracy === "number" && v.accuracy >= 0 && coordinates ? Math.round(v.accuracy) : null;
  const visitedAt = typeof v.visitedAt === "number" && v.visitedAt <= now + 600_000 && v.visitedAt >= now - 90 * DAY ? v.visitedAt : now;
  return {
    address,
    ownerUid: text(v.ownerUid, 128, "conta responsável"),
    data: {
      id: v.id,
      name,
      shopType: choice(v.shopType, Object.keys(SHOP_TYPES) as ShopType[], "tipo de comércio"),
      ...parseHours(v),
      staff: choice(v.staff, STAFF, "quantas pessoas trabalham"),
      womenOnStaff: choice(v.womenOnStaff, WOMEN, "mulheres na equipe"),
      adhesion,
      address: [address.street, address.number, address.city, address.state, address.postalCode].filter(Boolean).join(", "),
      neighborhood: address.district,
      phone: text(v.phone, 20, "telefone"),
      email,
      cnpj,
      notes,
      coordinates,
      accuracy,
      visitedAt,
    },
  };
}

const OWNER_ERRORS = { owner_missing: "A conta escolhida não é de um ponto de acolhimento", cnpj_locked: "O CNPJ já cadastrado não pode ser alterado", location_required: "Marque a posição no mapa para vincular a uma conta", invalid: "Confira os dados do ponto" } as const;

export class RegisterPoint {
  constructor(
    private readonly access: RegistryAccess,
    private readonly store: RegistryStore,
    private readonly locator: Locator,
    private readonly owners: OwnerPointCreator,
    private readonly clock: Clock,
    private readonly territory: string | null = null,
  ) {}

  /** Idempotente pelo id gerado no app: reenviar o mesmo cadastro não duplica. */
  async execute(uid: string, raw: unknown): Promise<{ id: string; created: boolean }> {
    const [staff, admin] = await Promise.all([this.access.isStaff(uid), this.access.isAdmin(uid)]);
    if (!staff) throw new HttpError(403, "Acesso restrito à equipe do projeto");
    const now = this.clock.now();
    const { data, address, ownerUid } = parseRegistration(raw, now);
    if (ownerUid && !admin) throw new HttpError(403, "Só a administração vincula uma conta");
    // Confere a chave antes de tocar no ponto da conta responsável.
    const before = await this.store.existing(data.id);
    if (before) {
      if (before.createdBy !== uid) throw new HttpError(409, "Este cadastro já existe");
      return { id: data.id, created: false };
    }
    const coordinates = data.coordinates ?? (await this.locator.execute({ address }));
    if (ownerUid) {
      try {
        await this.owners.execute({ ownerUid, name: data.name, ...(data.cnpj ? { cnpj: data.cnpj } : {}), activity: SHOP_TYPES[data.shopType], address: { ...address, number: address.number || "s/n" }, phone: data.phone ?? "", hours: data.hoursText ?? (data.hours === "nao_sei" ? "" : HOURS[data.hours]), ...(data.schedule ? { schedule: data.schedule } : {}), employeeCountRange: data.staff, ...(coordinates ? { coordinates } : {}) });
      } catch (e) {
        if (e instanceof CompanyAdminError) throw new HttpError(e.reason === "cnpj_locked" ? 409 : 422, OWNER_ERRORS[e.reason]);
        throw e;
      }
    }
    const name = (await this.store.personName(uid)) ?? "Equipe";
    const result = await this.store.create({ ...data, coordinates }, { uid, name }, now, this.territory, ownerUid);
    if (result === "conflict") throw new HttpError(409, "Este cadastro já existe");
    return { id: data.id, created: result === "created" };
  }
}

const REASON_MAX = 300;

export class DecideVisit {
  constructor(private readonly access: RegistryAccess, private readonly store: RegistryStore, private readonly clock: Clock) {}

  async execute(uid: string, id: unknown, approved: unknown, rawReason?: unknown): Promise<void> {
    if (!(await this.access.isAdmin(uid))) throw new HttpError(403, "Só a administração valida pontos");
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id) || typeof approved !== "boolean") throw new HttpError(422, "Decisão fora do formato esperado");
    // Quem cadastrou precisa saber o que corrigir (só o app antigo ainda não manda o motivo).
    const reason = approved || rawReason === undefined ? null : (text(rawReason, REASON_MAX, "motivo") ?? invalid("Escreva o que não confere"));
    const result = await this.store.decideVisit(id, approved, { uid, name: (await this.store.personName(uid)) ?? "Administração" }, this.clock.now(), reason);
    if (result === "not_found") throw new HttpError(404, "Cadastro não encontrado");
    if (result === "already_decided") throw new HttpError(409, "Este cadastro já foi avaliado");
  }
}

const iso = (ms: number | null) => (ms ? new Date(ms).toISOString() : null);

/** Junta pontos com conta e cadastros da equipe, sem repetir o mesmo lugar. */
export function mergeRegistry(points: PointRecord[], visits: VisitRecord[], viewer: { uid: string; admin: boolean }): RegistryItem[] {
  const pointIds = new Set(points.map((p) => p.id));
  const visitOf = new Map(visits.filter((v) => v.pointUid).map((v) => [v.pointUid!, v]));
  const profileOf = (v: VisitRecord, full: boolean) => ({ shopType: v.shopType, staff: v.staff, womenOnStaff: v.womenOnStaff, adhesion: v.adhesion, notes: full ? v.notes : null });
  const fromPoints = points.map((p): RegistryItem => {
    const v = visitOf.get(p.id);
    const mine = v?.createdBy === viewer.uid;
    const full = viewer.admin || mine;
    return {
      id: p.id, kind: "point", visitId: v?.id ?? null, name: p.name || v?.name || "", status: p.status, activity: p.activity, address: p.address, hours: p.hours, schedule: p.schedule, coordinates: p.coordinates,
      createdAt: iso(v?.createdAt ?? p.createdAt), registeredBy: v?.createdByName ?? SELF_REGISTERED, mine,
      contact: full ? { cnpj: p.cnpj ?? v?.cnpj ?? null, phone: p.phone ?? v?.phone ?? null, email: v?.email ?? null } : null,
      profile: v ? profileOf(v, full) : null, validatedBy: v?.validatedByName ?? null, inviteCode: null, employeeCountRange: p.employeeCountRange ?? null, onMap: p.status === "liberado" && p.onMap === true, rejectReason: null, resubmitted: p.status === "pending" && p.resubmitted === true, edit: viewer.admin && p.status === "liberado" ? (p.edit ?? null) : null,
    };
  });
  const fromVisits = visits.filter((v) => !v.pointUid || !pointIds.has(v.pointUid)).map((v): RegistryItem => {
    const mine = v.createdBy === viewer.uid;
    const full = viewer.admin || mine;
    return {
      id: v.id, kind: "visit", visitId: v.id, name: v.name || SHOP_TYPES[v.shopType], status: v.status, activity: SHOP_TYPES[v.shopType], address: [v.address, v.neighborhood].filter(Boolean).join(" · "), hours: v.hoursText ?? HOURS[v.hours], schedule: v.schedule, coordinates: v.coordinates,
      createdAt: iso(v.createdAt), registeredBy: v.createdByName, mine,
      contact: full ? { cnpj: v.cnpj, phone: v.phone, email: v.email } : null,
      profile: profileOf(v, full), validatedBy: v.validatedByName, inviteCode: full ? v.inviteCode : null, employeeCountRange: null, onMap: false, rejectReason: full && v.status === "rejected" ? (v.rejectReason ?? null) : null, resubmitted: false, edit: null,
    };
  });
  return [...fromPoints, ...fromVisits].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || a.name.localeCompare(b.name, "pt-BR"));
}

export class ListRegistry {
  constructor(private readonly access: RegistryAccess, private readonly store: RegistryStore) {}

  async execute(uid: string, q: { page: number; limit: number; scope?: string | null; filter?: string | null; search?: string | null }): Promise<RegistryPage> {
    const [staff, admin] = await Promise.all([this.access.isStaff(uid), this.access.isAdmin(uid)]);
    if (!staff) throw new HttpError(403, "Acesso restrito à equipe do projeto");
    const [points, visits] = await Promise.all([this.store.points(), this.store.visits()]);
    const term = fold((q.search ?? "").trim().slice(0, 80));
    const termDigits = digits(term);
    const base = mergeRegistry(points, visits, { uid, admin }).filter(
      (i) => (q.scope !== "mine" || i.mine) && (!term || fold(`${i.name} ${i.address} ${i.registeredBy}`).includes(term) || (termDigits.length >= 3 && (i.contact?.cnpj ?? "").includes(termDigits))),
    );
    const filter = q.filter && Object.hasOwn(FILTERS, q.filter) ? (q.filter as RegistryFilter) : "todos";
    const within = (f: RegistryFilter) => base.filter((i) => inFilter(i, f));
    const list = within(filter);
    const limit = Math.max(1, Math.min(50, Math.trunc(q.limit) || 5));
    const pages = Math.max(1, Math.ceil(list.length / limit));
    const page = Math.max(1, Math.min(pages, Math.trunc(q.page) || 1));
    const counts = Object.fromEntries((Object.keys(FILTERS) as RegistryFilter[]).map((f) => [f, within(f).length])) as Record<RegistryFilter, number>;
    return { items: list.slice((page - 1) * limit, page * limit), page, limit, total: list.length, pages, counts };
  }

  async one(uid: string, id: string): Promise<RegistryItem> {
    const [staff, admin] = await Promise.all([this.access.isStaff(uid), this.access.isAdmin(uid)]);
    if (!staff) throw new HttpError(403, "Acesso restrito à equipe do projeto");
    const [points, visits] = await Promise.all([this.store.points(), this.store.visits()]);
    const item = mergeRegistry(points, visits, { uid, admin }).find((i) => i.id === id);
    if (!item) throw new HttpError(404, "Ponto não encontrado");
    return item;
  }
}

export type Slice = { id: string; label: string; count: number };
export type RegistryReport = {
  total: number;
  withoutProfile: number;
  types: Slice[];
  hours: Slice[];
  women: Slice[];
  status: Slice[];
  staff: Slice[];
  adhesion: Slice[];
  /** Quem cadastrou: a equipe ou o próprio ponto. */
  origin: Slice[];
  /** Os bairros com mais pontos; o resto soma em "Outros bairros". */
  neighborhoods: Slice[];
  /** Cadastros por mês nos últimos 12 meses, com os meses vazios em zero. id "AAAA-MM". */
  timeline: Slice[];
};

const MAX_NEIGHBORHOODS = 8;
const TIMELINE_MONTHS = 12;
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const;

/** Últimos 12 meses até `now`, do mais antigo para o atual. */
export function monthlyTimeline(createdAt: readonly (string | null)[], now: number, timeZone: string): Slice[] {
  const current = monthKey(now, timeZone);
  const [year, month] = current.split("-").map(Number) as [number, number];
  const ids = Array.from({ length: TIMELINE_MONTHS }, (_, i) => {
    const index = year * 12 + (month - 1) - (TIMELINE_MONTHS - 1 - i);
    return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
  });
  const counts = new Map<string, number>();
  for (const at of createdAt) if (at) counts.set(monthKey(Date.parse(at), timeZone), (counts.get(monthKey(Date.parse(at), timeZone)) ?? 0) + 1);
  return ids.map((id) => ({ id, label: `${MONTHS[Number(id.slice(5)) - 1]}/${id.slice(2, 4)}`, count: counts.get(id) ?? 0 }));
}

/** Junta grafias iguais ("Centro", "centro ") e deixa só os maiores. */
export function topNeighborhoods(names: readonly (string | null | undefined)[]): Slice[] {
  const groups = new Map<string, Slice>();
  for (const raw of names) {
    const label = raw?.trim();
    if (!label) continue;
    const id = fold(label);
    const group = groups.get(id);
    if (group) group.count++;
    else groups.set(id, { id, label, count: 1 });
  }
  const sorted = [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "pt-BR"));
  if (sorted.length <= MAX_NEIGHBORHOODS) return sorted;
  const rest = sorted.slice(MAX_NEIGHBORHOODS - 1).reduce((sum, s) => sum + s.count, 0);
  return [...sorted.slice(0, MAX_NEIGHBORHOODS - 1), { id: "outros-bairros", label: "Outros bairros", count: rest }];
}

/** Números para os gráficos do relatório (só admin), sem dado pessoal. */
export class ReportRegistry {
  constructor(
    private readonly access: RegistryAccess,
    private readonly store: RegistryStore,
    private readonly clock: Clock,
    private readonly timeZone: string = "America/Maceio",
  ) {}

  async execute(uid: string, q: { filter?: string | null; shopType?: string | null; women?: string | null }): Promise<RegistryReport> {
    if (!(await this.access.isAdmin(uid))) throw new HttpError(403, "Acesso restrito à administração");
    const [points, visits] = await Promise.all([this.store.points(), this.store.visits()]);
    const statuses = q.filter && Object.hasOwn(FILTERS, q.filter) ? FILTERS[q.filter as RegistryFilter] : null;
    const hoursOf = new Map(visits.map((v) => [v.id, v.hours]));
    const ownOf = new Map(points.map((p) => [p.id, p]));
    const districtOf = new Map(visits.map((v) => [v.id, v.neighborhood]));
    const items = mergeRegistry(points, visits, { uid, admin: true }).filter(
      (i) => (!statuses || statuses.includes(i.status)) && (!q.shopType || i.profile?.shopType === q.shopType) && (!q.women || i.profile?.womenOnStaff === q.women),
    );
    const known = items.filter((i) => i.profile);
    const tally = (labels: Record<string, string>, key: (i: RegistryItem) => string | null | undefined): Slice[] =>
      Object.entries(labels).map(([id, label]) => ({ id, label, count: items.filter((i) => key(i) === id).length })).filter((s) => s.count > 0);
    // Horário e equipe o próprio ponto também informa; o dado dele, mais novo, vale antes do da visita.
    const own = (i: RegistryItem) => (i.kind === "point" ? ownOf.get(i.id) : undefined);
    const hoursKey = (i: RegistryItem) => (own(i)?.schedule?.length ? hoursTypeOf(own(i)!.schedule!) : hoursOf.get(i.visitId ?? ""));
    const staffKey = (i: RegistryItem) => own(i)?.employeeCountRange ?? i.profile?.staff;
    return {
      total: items.length,
      withoutProfile: items.length - known.length,
      types: tally(SHOP_TYPES, (i) => i.profile?.shopType).sort((a, b) => b.count - a.count),
      hours: tally(HOURS, hoursKey),
      staff: tally({ "1": "1 pessoa", "2a5": "2 a 5 pessoas", "6mais": "6 ou mais" }, staffKey),
      adhesion: [1, 2, 3, 4, 5].map((n) => ({ id: String(n), label: String(n), count: known.filter((i) => i.profile?.adhesion === n).length })),
      origin: [
        { id: "equipe", label: "Pela equipe", count: known.length },
        { id: "ponto", label: "Pelo próprio ponto", count: items.length - known.length },
      ].filter((s) => s.count > 0),
      neighborhoods: topNeighborhoods(items.map((i) => districtOf.get(i.visitId ?? ""))),
      timeline: monthlyTimeline(items.map((i) => i.createdAt), this.clock.now(), this.timeZone),
      women: tally({ sim: "Com mulheres", nao: "Sem mulheres", nao_sei: "Não informado" }, (i) => i.profile?.womenOnStaff),
      status: (Object.keys(FILTERS) as RegistryFilter[]).filter((f) => FILTERS[f]).map((f) => ({ id: f, label: { todos: "", pendentes: "Pendentes", aguardando: "Aguardando conta", ativos: "Aprovados", desativados: "Desativados" }[f], count: items.filter((i) => FILTERS[f]!.includes(i.status)).length })),
    };
  }
}
