import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { isTerritoryId } from "../../shared/territory/territory.js";
import { isDayKey } from "../../shared/territory/zonedTime.js";
import { isExportDataset, isExportFormat, type ExportDataset, type ExportFormat } from "./exportRows.js";

/**
 * Link de download de vida curta (issue #115). O app pede o link com o token do
 * Firebase e abre no navegador, que baixa o arquivo sem precisar de login. O
 * link não leva dado pessoal: só o pedido, o prazo e o uid de quem pediu (para
 * conferir de novo se ainda é da equipe).
 */
export const EXPORT_LINK_TTL_MS = 10 * 60_000;

export type ExportRequest = { dataset: ExportDataset; format: ExportFormat; territorio: string | null; de: string | null; ate: string | null };
export type ExportLinkPayload = ExportRequest & { uid: string; exp: number };

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64url");

export function createExportToken(payload: ExportLinkPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

const optional = (v: unknown, valid: (v: unknown) => boolean) => (v === null || v === undefined || v === "" ? null : valid(v) ? (v as string) : undefined);

/** Lê dataset, formato, território e período; null se algo vier fora do esperado. */
export function parseExportRequest(raw: unknown): ExportRequest | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const territorio = optional(r.territorio, isTerritoryId);
  const de = optional(r.de, isDayKey);
  const ate = optional(r.ate, isDayKey);
  if (!isExportDataset(r.dataset) || !isExportFormat(r.format) || territorio === undefined || de === undefined || ate === undefined) return null;
  return { dataset: r.dataset, format: r.format, territorio, de, ate };
}

/** null se a assinatura não confere, se venceu ou se o conteúdo não é um pedido válido. */
export function verifyExportToken(token: string, secret: string, now: number): ExportLinkPayload | null {
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Record<string, unknown>;
    const request = parseExportRequest(payload);
    if (!request || typeof payload.uid !== "string" || typeof payload.exp !== "number" || payload.exp <= now) return null;
    return { ...request, uid: payload.uid, exp: payload.exp };
  } catch {
    return null;
  }
}

/**
 * Segredo do link: EXPORT_LINK_SECRET ou, sem ele, derivado da chave da conta de
 * serviço (que já é segredo na Vercel). null quando não há nenhum dos dois.
 */
export function exportLinkSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.EXPORT_LINK_SECRET) return env.EXPORT_LINK_SECRET;
  if (!env.FIREBASE_SERVICE_ACCOUNT) return null;
  return createHash("sha256").update(`ponto-helo:export-link:${env.FIREBASE_SERVICE_ACCOUNT}`).digest("base64url");
}
