import type { Clock } from "../../shared/clock.js";
import { HttpError } from "../../shared/http/httpError.js";

/** Um login num aparelho ou navegador. O rótulo é genérico ("Chrome · Android"), sem modelo nem IP. */
export type StoredSession = { id: string; label: string; createdAt: number; lastSeenAt: number; ended: boolean; endedAt?: number };
export type SessionView = Omit<StoredSession, "ended" | "endedAt">;
export type PastSession = SessionView & { endedAt: number };
export interface SessionStore {
  /** Lê, transforma e grava numa transação. */
  update(uid: string, change: (current: StoredSession[]) => StoredSession[]): Promise<StoredSession[]>;
  list(uid: string): Promise<StoredSession[]>;
}

const MAX_SESSIONS = 30;
/** Por quanto tempo um acesso encerrado fica no histórico. */
export const HISTORY_MS = 90 * 24 * 60 * 60 * 1000;

const endedAtOf = (s: StoredSession) => s.endedAt ?? s.lastSeenAt;
const ID = /^[A-Za-z0-9_-]{8,64}$/;

/** Aparelhos com a conta aberta: registrar, listar e encerrar um ou todos. */
export class ManageSessions {
  constructor(
    private readonly store: SessionStore,
    private readonly logins: { revokeRefreshTokens(uid: string): Promise<void> },
    private readonly clock: Clock,
  ) {}

  async touch(uid: string, rawId: unknown, rawLabel: unknown): Promise<{ active: boolean }> {
    const id = this.id(rawId);
    const label = typeof rawLabel === "string" && rawLabel.trim() ? rawLabel.trim().slice(0, 60) : "Aparelho";
    const now = this.clock.now();
    const after = await this.store.update(uid, (current) => {
      const known = current.find((s) => s.id === id);
      if (known?.ended) return current;
      const next: StoredSession = { id, label, createdAt: known?.createdAt ?? now, lastSeenAt: now, ended: false };
      return [next, ...current.filter((s) => s.id !== id && !(s.ended && endedAtOf(s) < now - HISTORY_MS))].sort((a, b) => b.lastSeenAt - a.lastSeenAt).slice(0, MAX_SESSIONS);
    });
    return { active: !after.find((s) => s.id === id)?.ended };
  }

  /** Os aparelhos com a conta aberta e, à parte, os acessos já encerrados. */
  async list(uid: string): Promise<{ sessions: SessionView[]; history: PastSession[] }> {
    const since = this.clock.now() - HISTORY_MS;
    const all = await this.store.list(uid);
    const view = ({ id, label, createdAt, lastSeenAt }: StoredSession): SessionView => ({ id, label, createdAt, lastSeenAt });
    return {
      sessions: all.filter((s) => !s.ended).sort((a, b) => b.lastSeenAt - a.lastSeenAt).map(view),
      history: all.filter((s) => s.ended && endedAtOf(s) >= since).map((s) => ({ ...view(s), endedAt: endedAtOf(s) })).sort((a, b) => b.endedAt - a.endedAt),
    };
  }

  async end(uid: string, rawId: unknown): Promise<void> {
    const id = this.id(rawId);
    await this.store.update(uid, (current) => current.map((s) => (s.id === id ? this.ended(s) : s)));
  }

  /** Encerra todos e invalida os tokens: cada aparelho precisa da senha de novo. */
  async endAll(uid: string): Promise<void> {
    await this.logins.revokeRefreshTokens(uid);
    await this.store.update(uid, (current) => current.map((s) => this.ended(s)));
  }

  private ended(s: StoredSession): StoredSession {
    return s.ended ? s : { ...s, ended: true, endedAt: this.clock.now() };
  }

  private id(value: unknown): string {
    if (typeof value !== "string" || !ID.test(value)) throw new HttpError(422, "Sessão inválida");
    return value;
  }
}
