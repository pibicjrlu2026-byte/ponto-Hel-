import * as SecureStore from "expo-secure-store";
import type { Profile } from "../domain/types";

/** Armazenamento de texto (SecureStore no app; um Map nos testes). */
export type TextStorage = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

const KEY = "ponto-helo.profile";

type Saved = { uid: string; name: string; role: Profile["role"]; emailVerified?: boolean; admin?: boolean };

function parse(raw: string | null): Saved | null {
  try {
    const v = raw ? (JSON.parse(raw) as Partial<Saved>) : null;
    return v && typeof v.uid === "string" && typeof v.name === "string" && (v.role === "user" || v.role === "company") ? (v as Saved) : null;
  } catch {
    return null;
  }
}

/**
 * Último perfil carregado, guardado no aparelho (issue #156). Ao voltar do
 * disfarce o app remonta e o perfil viria de novo do servidor; com o cache o
 * botão de alerta aparece na hora. Fica na memória (mesma sessão do app) e no
 * armazenamento seguro (app reaberto). Some ao sair da conta.
 */
export function createProfileCache(storage: TextStorage) {
  let memory: Saved | null = null;
  const toProfile = (s: Saved | null, uid: string): Profile | null =>
    s && s.uid === uid ? { name: s.name, role: s.role, ...(typeof s.emailVerified === "boolean" ? { emailVerified: s.emailVerified } : {}) } : null;
  return {
    /** Síncrono: só o que já está na memória. */
    peek: (uid: string) => toProfile(memory, uid),
    async load(uid: string): Promise<Profile | null> {
      if (!memory) memory = parse(await storage.getItemAsync(KEY).catch(() => null));
      return toProfile(memory, uid);
    },
    async save(uid: string, profile: Profile): Promise<void> {
      const admin = memory?.uid === uid ? memory.admin : undefined;
      memory = { uid, name: profile.name, role: profile.role, ...(admin ? { admin } : {}), ...(profile.emailVerified !== undefined ? { emailVerified: profile.emailVerified } : {}) };
      await storage.setItemAsync(KEY, JSON.stringify(memory)).catch(() => undefined);
    },
    /** Último acesso de administração confirmado pelo servidor (vale quando não dá para conferir agora). */
    wasAdmin: (uid: string): boolean => memory?.uid === uid && memory.admin === true,
    async saveAdmin(uid: string, admin: boolean): Promise<void> {
      if (memory?.uid !== uid || Boolean(memory.admin) === admin) return;
      memory = { ...memory, admin };
      await storage.setItemAsync(KEY, JSON.stringify(memory)).catch(() => undefined);
    },
    async clear(): Promise<void> {
      memory = null;
      await storage.deleteItemAsync(KEY).catch(() => undefined);
    },
  };
}

export type ProfileCache = ReturnType<typeof createProfileCache>;

export const secureProfileCache = createProfileCache(SecureStore);
