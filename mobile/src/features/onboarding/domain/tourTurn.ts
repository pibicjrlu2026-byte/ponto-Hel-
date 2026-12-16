import { createMemoryStore } from "@/features/alerts/domain/activeHelp";

/**
 * Um guia por vez: guarda o uid da conta cujo tour de boas-vindas já terminou
 * ou não será mostrado. As dicas do mapa e do estabelecimento só abrem depois disso.
 */
export const accountTourDoneStore = createMemoryStore<string>();

/** Sem resposta neste tempo (rede lenta), as dicas seguem sem esperar o tour. */
export const TOUR_WAIT_MS = 8_000;

/** Sem conta não há tour de boas-vindas. O valor de outra conta não vale para esta. */
export const tipsCanOpen = (uid: string | null, doneFor: string | null): boolean => uid === null || uid === doneFor;
