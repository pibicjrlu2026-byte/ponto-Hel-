import type { RateLimiter } from "../rateLimit/ports.js";
import { HttpError } from "./httpError.js";

export async function enforceRateLimit(limiter: RateLimiter, key: string): Promise<void> {
  const decision = await limiter.hit(key);
  if (!decision.allowed) {
    throw new HttpError(429, "Muitas requisições. Tente de novo em instantes.", {}, { "Retry-After": String(decision.retryAfterS) });
  }
}
