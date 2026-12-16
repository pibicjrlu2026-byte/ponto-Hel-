import type { Clock } from "../../shared/clock.js";
import { HttpError } from "../../shared/http/httpError.js";

/**
 * Cancelamento de um pedido de ajuda. A justificativa é opcional, mas quem
 * cancela pode estar sendo forçada: sem explicação, o lugar de onde o alerta saiu
 * fica com a administração, com a recomendação de enviar à polícia. Justificou, o
 * lugar é apagado na hora.
 */
export const JUSTIFICATION_MAX = 500;
/** Fechou o app sem responder: depois disto conta como não justificado. */
export const JUSTIFY_WITHIN_MS = 15 * 60_000;
/** Mesmo prazo dos alertas (docs/lgpd.md). */
export const CANCELLATION_RETENTION_MS = 365 * 24 * 60 * 60_000;
/** Endereços buscados por consulta da equipe: o serviço de mapas aceita um por segundo. */
const ADDRESSES_PER_LIST = 3;
const LIST_LIMIT = 100;

export type CancellationReview = "open" | "forwarded" | "dismissed";
export type Place = { lat: number; lng: number };

export type Cancellation = {
  id: string;
  /** null depois que a pessoa apaga o histórico ou a conta. */
  fromUid: string | null;
  pointName: string | null;
  alertAt: number | null;
  cancelledAt: number;
  place: Place | null;
  address: string | null;
  justification: string | null;
  /** Ela disse que não quer justificar. */
  declined: boolean;
  review: CancellationReview;
};

/** Onde e quando o alerta começou. */
export type AlertOrigin = { place: Place | null; alertAt: number | null; pointName: string | null };

export interface CancellationStore {
  originOf(alertIds: string[]): Promise<AlertOrigin>;
  get(id: string): Promise<Cancellation | null>;
  /** Não sobrescreve: repetir o cancelamento mantém o primeiro registro. */
  createIfAbsent(cancellation: Cancellation, expireAt: number): Promise<void>;
  /** Grava a justificativa. `erasePlace`: apaga o lugar e o endereço. */
  justify(id: string, text: string, erasePlace: boolean): Promise<void>;
  decline(id: string): Promise<void>;
  saveAddress(id: string, address: string): Promise<void>;
  review(id: string, status: CancellationReview, by: string, at: number): Promise<void>;
  recent(limit: number): Promise<Cancellation[]>;
}

/** Endereço aproximado de um lugar; null quando não dá para saber. */
export interface AddressLookup {
  addressOf(place: Place): Promise<string | null>;
}

export const isSuspicious = (c: Cancellation, now: number): boolean => c.justification === null && (c.declined || now - c.cancelledAt >= JUSTIFY_WITHIN_MS);

/** Resposta dela depois de cancelar: o motivo, ou null se não quiser justificar. */
export class JustifyCancellation {
  constructor(private readonly store: CancellationStore) {}

  async execute(uid: string, key: string, input: unknown): Promise<{ justified: boolean }> {
    if (input !== null && typeof input !== "string") throw new HttpError(422, "Justificativa inválida");
    const text = input?.trim() ?? "";
    if (text.length > JUSTIFICATION_MAX) throw new HttpError(422, `A justificativa pode ter até ${JUSTIFICATION_MAX} caracteres`);
    const found = await this.store.get(key);
    if (!found || found.fromUid !== uid) throw new HttpError(404, "Cancelamento não encontrado");
    if (found.justification !== null) return { justified: true };
    if (!text) {
      await this.store.decline(key);
      return { justified: false };
    }
    // Depois que a equipe já agiu, o registro do que foi enviado não muda.
    await this.store.justify(key, text, found.review === "open");
    return { justified: true };
  }
}

type AdminAccess = { isAdmin(uid: string): Promise<boolean> };

/** Atividades suspeitas para a administração (pesquisadoras não veem: é o lugar de uma pessoa). */
export class SuspiciousCancellations {
  constructor(
    private readonly admins: AdminAccess,
    private readonly store: CancellationStore,
    private readonly lookup: AddressLookup,
    private readonly clock: Clock,
  ) {}

  async list(uid: string): Promise<Cancellation[]> {
    await this.require(uid);
    const now = this.clock.now();
    const found = (await this.store.recent(LIST_LIMIT)).filter((c) => isSuspicious(c, now));
    let left = ADDRESSES_PER_LIST;
    for (const c of found) {
      if (c.address || !c.place || left === 0) continue;
      left--;
      // Sem o endereço, o lugar no mapa já serve: a falha aqui não esconde o caso.
      c.address = await this.lookup.addressOf(c.place).catch(() => null);
      if (c.address) await this.store.saveAddress(c.id, c.address);
    }
    return found;
  }

  async review(uid: string, id: unknown, status: unknown): Promise<void> {
    await this.require(uid);
    if (typeof id !== "string" || (status !== "forwarded" && status !== "dismissed")) throw new HttpError(422, "id ou status inválidos");
    const found = await this.store.get(id);
    if (!found || !isSuspicious(found, this.clock.now())) throw new HttpError(404, "Registro não encontrado");
    await this.store.review(id, status, uid, this.clock.now());
  }

  private async require(uid: string): Promise<void> {
    if (!(await this.admins.isAdmin(uid))) throw new HttpError(403, "Acesso restrito à administração");
  }
}
