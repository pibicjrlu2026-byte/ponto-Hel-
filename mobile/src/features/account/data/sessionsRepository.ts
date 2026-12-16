import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { firebaseAccountRepository } from "@/features/auth/data/firebaseAccountRepository";
import { apiRequest } from "@/shared/api/client";
import { randomId } from "@/shared/crypto";
import { deviceLabel } from "../domain/deviceLabel";

export type AccountSession = { id: string; label: string; createdAt: string; lastSeenAt: string; current: boolean };
export type PastSession = { id: string; label: string; createdAt: string; endedAt: string };

/** Sair não pode esperar uma rede ruim. */
const CLOSE_TIMEOUT_MS = 4000;
const KEY = "account.session.v1";
const SEPARATOR = "|";

/** Um id por login neste aparelho, preso à conta: outra conta no mesmo aparelho nunca reaproveita. */
async function sessionId(): Promise<string> {
  const uid = firebaseAccountRepository.currentUser()?.uid ?? "";
  const saved = await SecureStore.getItemAsync(KEY).catch(() => null);
  const [owner, known] = saved?.includes(SEPARATOR) ? saved.split(SEPARATOR) : [uid, saved];
  if (known && owner === uid) return known;
  const id = randomId();
  await SecureStore.setItemAsync(KEY, `${uid}${SEPARATOR}${id}`).catch(() => undefined);
  return id;
}

const call = <T>(action: string, body: Record<string, unknown>, timeoutMs?: number) => apiRequest<T>(`/api/me?action=${action}`, { method: "POST", auth: true, body, timeoutMs });

export const sessionsRepository = {
  /** Registra o acesso deste aparelho. `active` falso: foi encerrado em outro lugar. */
  async touch(): Promise<boolean> {
    const agent = typeof navigator === "undefined" ? "" : (navigator.userAgent ?? "");
    return (await call<{ active: boolean }>("session-touch", { id: await sessionId(), label: deviceLabel(Platform.OS, agent) })).active;
  },
  async list(): Promise<{ active: AccountSession[]; history: PastSession[] }> {
    const mine = await sessionId();
    const { sessions, history = [] } = await apiRequest<{ sessions: Omit<AccountSession, "current">[]; history?: PastSession[] }>("/api/me?action=sessions", { auth: true });
    return { active: sessions.map((s) => ({ ...s, current: s.id === mine })).sort((a, b) => Number(b.current) - Number(a.current)), history };
  },
  async end(id: string): Promise<void> {
    await call("session-end", { id });
  },
  async endAll(): Promise<void> {
    await call("session-end-all", {});
  },
  /** Sair: encerra este acesso no servidor, que passa para o histórico. Precisa vir antes do signOut. */
  async close(): Promise<void> {
    await call("session-end", { id: await sessionId() }, CLOSE_TIMEOUT_MS);
  },
  /** Ao sair: o próximo login neste aparelho é outra sessão. */
  async forget(): Promise<void> {
    await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
  },
};
