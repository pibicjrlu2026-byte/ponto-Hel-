import type { AccessCodeType } from "../data/userAdminRepository";

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const MODE: Record<AccessCodeType, string> = { researcher: "pesquisador", admin: "admin" };

/** Mensagem pronta para mandar à pessoa, com o endereço do app e o modo que o código ativa. */
export const accessCodeMessage = ({ code, type, expiresAt, homeUrl }: { code: string; type: AccessCodeType; expiresAt: string; homeUrl: string }) =>
  `Código de acesso ao Ponto Helô (${homeUrl}):\n\n${code}\n\nEle é de uso único, vence em ${DATE.format(new Date(expiresAt))} e deve ser informado no app para ativar o acesso no modo ${MODE[type]}.`;

/** Mensagem da API quando ajuda; a de rede vira um texto que a pessoa entende. */
export const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : fallback);
