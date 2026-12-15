import { isValidCoordinates, type Coordinates } from "@/shared/geo/geo";
import { trimmedOrNull } from "@/shared/validation/text";

// Visita de campo a um comércio (issue #113). Espelha mappedShops/{id} em
// firebase/firestore.rules: qualquer campo novo precisa entrar lá também.

export type ShopType = "mercadinho" | "farmacia" | "padaria" | "salao" | "lanchonete" | "loja" | "servico" | "outro";
export type Hours = "comercial" | "estendido" | "24h" | "nao_sei";
export type Staff = "1" | "2a5" | "6mais";
export type WomenOnStaff = "sim" | "nao" | "nao_sei";
export type Adhesion = 1 | 2 | 3 | 4 | 5;
export type VisitStatus = "pending" | "validated" | "rejected";

type Option<T extends string | number> = { value: T; label: string };

export const SHOP_TYPES: readonly Option<ShopType>[] = [
  { value: "mercadinho", label: "Mercadinho" },
  { value: "farmacia", label: "Farmácia" },
  { value: "padaria", label: "Padaria" },
  { value: "salao", label: "Salão de beleza" },
  { value: "lanchonete", label: "Lanchonete ou bar" },
  { value: "loja", label: "Loja" },
  { value: "servico", label: "Serviço (oficina, gráfica…)" },
  { value: "outro", label: "Outro" },
];

export const HOURS: readonly Option<Hours>[] = [
  { value: "comercial", label: "Horário comercial" },
  { value: "estendido", label: "Até a noite" },
  { value: "24h", label: "24 horas" },
  { value: "nao_sei", label: "Não sei" },
];

export const STAFF: readonly Option<Staff>[] = [
  { value: "1", label: "1 pessoa" },
  { value: "2a5", label: "2 a 5" },
  { value: "6mais", label: "6 ou mais" },
];

export const WOMEN_ON_STAFF: readonly Option<WomenOnStaff>[] = [
  { value: "sim", label: "Sim" },
  { value: "nao", label: "Não" },
  { value: "nao_sei", label: "Não sei" },
];

/** Potencial de adesão: 1 (sem interesse) a 5 (quer participar). */
export const ADHESION: readonly Option<Adhesion>[] = [
  { value: 1, label: "1 · Sem interesse" },
  { value: 2, label: "2 · Pouco interesse" },
  { value: 3, label: "3 · Talvez" },
  { value: 4, label: "4 · Interessado" },
  { value: 5, label: "5 · Quer participar" },
];

export const STATUS_LABEL: Record<VisitStatus, string> = {
  pending: "Aguardando validação",
  validated: "Validado",
  rejected: "Dados não conferem",
};

export const NOTES_MAX_LENGTH = 500;
const NAME_MAX = 80;
const ADDRESS_MAX = 160;

export type VisitForm = {
  shopName: string;
  shopType: ShopType | null;
  address: string;
  postalCode: string;
  street: string;
  number: string;
  neighborhood: string;
  /** E-mail do comércio para o convite (opcional). */
  shopEmail: string;
  hours: Hours | null;
  staff: Staff | null;
  womenOnStaff: WomenOnStaff | null;
  adhesion: Adhesion | null;
  notes: string;
};

export type Position = Coordinates & { accuracy: number | null };

/** O que vai para o Firestore, com a data da visita em milissegundos (cabe na fila local). */
export type VisitData = {
  createdBy: string;
  createdByName: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  shopName?: string;
  shopType: ShopType;
  address?: string;
  neighborhood?: string;
  shopEmail?: string;
  hours: Hours;
  staff: Staff;
  womenOnStaff: WomenOnStaff;
  adhesion: Adhesion;
  notes?: string;
  visitedAtMs: number;
};

/** Visita salva no aparelho, esperando envio. O ID é gerado aqui e torna o reenvio seguro. */
export type QueuedVisit = { id: string; data: VisitData };

/** Registro como a equipe vê na lista. */
export type MappedShop = VisitData & {
  id: string;
  status: VisitStatus;
  validatedBy?: string;
  validatedByName?: string;
  inviteCode?: string;
  pointUid?: string;
  /** O convite já foi enviado por e-mail pela API. */
  inviteEmailSent?: boolean;
};

export const emptyVisitForm = (): VisitForm => ({
  shopName: "",
  shopType: null,
  address: "",
  postalCode: "",
  street: "",
  number: "",
  neighborhood: "",
  shopEmail: "",
  hours: null,
  staff: null,
  womenOnStaff: null,
  adhesion: null,
  notes: "",
});

// CPF (com ou sem pontuação) ou telefone com 8 dígitos ou mais.
const CPF_PATTERN = /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/;
const PHONE_PATTERN = /(\d[\s().-]?){8,}/;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const EMAIL_MAX = 120;

/** E-mail do comércio limpo, null se vazio; undefined se inválido. */
export function shopEmailOf(text: string): string | null | undefined {
  const email = text.trim().toLowerCase();
  if (!email) return null;
  return email.length <= EMAIL_MAX && EMAIL_PATTERN.test(email) ? email : undefined;
}

/** Observações não guardam documento nem telefone pessoal de quem atende. */
export function hasPersonalData(text: string): boolean {
  return CPF_PATTERN.test(text) || PHONE_PATTERN.test(text);
}

export function visitFormProblem(form: VisitForm, position: Position | null): string | null {
  if (position && !isValidCoordinates(position)) return "Confira a localização informada.";
  if (!form.shopType) return "Escolha o tipo de comércio.";
  if (!form.hours) return "Informe o horário de funcionamento.";
  if (!form.staff) return "Informe quantas pessoas trabalham lá.";
  if (!form.womenOnStaff) return "Informe se há mulheres na equipe.";
  if (!form.adhesion) return "Marque o potencial de adesão.";
  if (shopEmailOf(form.shopEmail) === undefined) return "Confira o e-mail do comércio.";
  // Só nas observações: no endereço, o CEP pareceria um telefone.
  if (hasPersonalData(form.notes)) return "Não anote CPF nem telefone pessoal.";
  return null;
}

/** Monta os dados da visita só com os campos preenchidos. Chame depois de visitFormProblem. */
export function toVisitData(form: VisitForm, position: Position | null, author: { uid: string; name: string }, now: number): VisitData {
  if (!form.shopType || !form.hours || !form.staff || !form.womenOnStaff || !form.adhesion) throw new Error("Formulário incompleto");
  const addressText = [form.street.trim(), form.number.trim(), form.address.trim(), form.postalCode.trim()].filter(Boolean).join(", ");
  const optional = {
    shopName: trimmedOrNull(form.shopName, NAME_MAX),
    address: trimmedOrNull(addressText, ADDRESS_MAX),
    neighborhood: trimmedOrNull(form.neighborhood, NAME_MAX),
    shopEmail: shopEmailOf(form.shopEmail) ?? null,
    notes: trimmedOrNull(form.notes, NOTES_MAX_LENGTH),
  };
  return {
    createdBy: author.uid,
    createdByName: author.name.trim().slice(0, NAME_MAX),
    ...(position ? { lat: position.latitude, lng: position.longitude } : {}),
    ...(position && position.accuracy !== null && position.accuracy >= 0 ? { accuracy: Math.round(position.accuracy) } : {}),
    ...Object.fromEntries(Object.entries(optional).filter(([, v]) => v !== null)),
    shopType: form.shopType,
    hours: form.hours,
    staff: form.staff,
    womenOnStaff: form.womenOnStaff,
    adhesion: form.adhesion,
    visitedAtMs: now,
  };
}

/** A autora nunca valida o próprio registro; só registros pendentes são validados. */
export const canValidate = (shop: MappedShop, uid: string) => shop.status === "pending" && shop.createdBy !== uid;

/** Convite só para comércio validado que ainda não se cadastrou. */
export const canInvite = (shop: MappedShop) => shop.status === "validated" && !shop.pointUid;

/** Convite por e-mail: comércio com e-mail que ainda não se cadastrou, enviado por quem registrou. */
export const canEmailInvite = (shop: MappedShop, uid: string) =>
  Boolean(shop.shopEmail) && !shop.pointUid && shop.status !== "rejected" && shop.createdBy === uid;

export const labelOf = <T extends string | number>(options: readonly Option<T>[], value: T) =>
  options.find((o) => o.value === value)?.label ?? String(value);
