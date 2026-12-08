import * as SecureStore from "expo-secure-store";
import type { ResearcherStatus } from "./fieldworkRepository";

const key = (uid: string) => `fieldwork.role.${uid}`;
const VALUES: readonly ResearcherStatus[] = ["none", "requested", "researcher"];

/** Último papel conhecido, para a pesquisadora abrir a coleta mesmo sem internet. */
export const roleCache = {
  async read(uid: string): Promise<ResearcherStatus | null> {
    const value = await SecureStore.getItemAsync(key(uid)).catch(() => null);
    return VALUES.find((v) => v === value) ?? null;
  },
  async write(uid: string, status: ResearcherStatus): Promise<void> {
    await SecureStore.setItemAsync(key(uid), status).catch(() => undefined);
  },
};
