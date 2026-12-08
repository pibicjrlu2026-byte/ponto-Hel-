import { createHash, timingSafeEqual } from "node:crypto";
import { HttpError } from "./httpError.js";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Rotas chamadas pelo Vercel Cron: a Vercel manda `Authorization: Bearer <CRON_SECRET>`.
 * Sem a variável configurada a rota fica fechada (503), nunca aberta.
 */
export function requireCronSecret(request: Request): void {
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new HttpError(503, "Tarefa agendada não configurada", { configured: false });
  const received = request.headers.get("authorization") ?? "";
  // Compara os resumos SHA-256 em tempo constante (não vaza tamanho nem prefixo).
  if (!timingSafeEqual(digest(received), digest(`Bearer ${secret}`))) throw new HttpError(401, "Não autorizado");
}
