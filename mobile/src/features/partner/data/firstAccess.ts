import { useEffect, useSyncExternalStore } from "react";
import { apiRequest } from "@/shared/api/client";
import { createMemoryStore } from "@/shared/state/memoryStore";

/** O que falta no primeiro acesso do ponto: aceitar os termos e trocar a senha que a equipe entregou. */
export type FirstAccess = { uid: string; needsConsent: boolean; temporaryPassword: boolean };
export const firstAccessStore = createMemoryStore<FirstAccess>();

/** Avisa a API que o ponto entrou: a senha provisória some do painel da equipe, e o cadastro passa a existir se faltar. */
export async function startPartner(uid: string, body: { consent?: true; passwordChanged?: true } = {}): Promise<void> {
  const result = await apiRequest<Omit<FirstAccess, "uid">>("/api/me?action=partner-start", { method: "POST", auth: true, body });
  firstAccessStore.set({ uid, ...result });
}

/** Chama uma vez por conta em cada abertura do app; sem internet, tenta na próxima. `onReady`: o cadastro já existe. */
export function useFirstAccess(uid: string | null, onReady: () => void): FirstAccess | null {
  const state = useSyncExternalStore(firstAccessStore.subscribe, firstAccessStore.get);
  const mine = state?.uid === uid ? state : null;
  const known = mine !== null;
  useEffect(() => {
    if (!uid || known) return;
    let alive = true;
    startPartner(uid).then(() => alive && onReady(), () => undefined);
    return () => {
      alive = false;
    };
    // Só a conta importa: `onReady` muda a cada desenho da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, known]);
  return mine;
}
