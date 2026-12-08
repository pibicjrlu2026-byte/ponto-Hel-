export type RateLimitPolicy = { limit: number; windowMs: number };

export type RateLimitDecision = { allowed: true } | { allowed: false; retryAfterS: number };

/**
 * Conta requisições por chave (uid ou IP). Assíncrono para que um armazenamento
 * compartilhado (Upstash, Vercel KV) possa substituir a versão em memória.
 */
export interface RateLimiter {
  hit(key: string): Promise<RateLimitDecision>;
}
