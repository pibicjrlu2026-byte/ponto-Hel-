import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { apiRequest } from "@/shared/api/client";
import { randomId } from "@/shared/crypto";
import { deviceLabel } from "../domain/deviceLabel";

export type AccountSession = { id: string; label: string; createdAt: string; lastSeenAt: string; current: boolean };

const KEY = "account.session.v1";

/** Um id por login neste aparelho; não identifica o aparelho fora da conta. */
async function sessionId(): Promise<string> {
  const saved = await SecureStore.getItemAsync(KEY).catch(() => null);
  if (saved) return saved;
  const id = randomId();
  await SecureStore.setItemAsync(KEY, id).catch(() => undefined);
  return id;
}

const call = <T>(action: string, body: Record<string, unknown>) => apiRequest<T>(`/api/me?action=${action}`, { method: "POST", auth: true, body });

export const sessionsRepository = {
  /** Registra o acesso deste aparelho. `active` falso: foi encerrado em outro lugar. */
  async touch(): Promise<boolean> {
    const agent = typeof navigator === "undefined" ? "" : (navigator.userAgent ?? "");
    return (await call<{ active: boolean }>("session-touch", { id: await sessionId(), label: deviceLabel(Platform.OS, agent) })).active;
  },
  async list(): Promise<AccountSession[]> {
    const mine = await sessionId();
    const { sessions } = await apiRequest<{ sessions: Omit<AccountSession, "current">[] }>("/api/me?action=sessions", { auth: true });
    return sessions.map((s) => ({ ...s, current: s.id === mine })).sort((a, b) => Number(b.current) - Number(a.current));
  },
  async end(id: string): Promise<void> {
    await call("session-end", { id });
  },
  async endAll(): Promise<void> {
    await call("session-end-all", {});
  },
  /** Ao sair: o próximo login neste aparelho é outra sessão. */
  async forget(): Promise<void> {
    await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
  },
};
