import { systemClock, type Clock } from "../clock.js";
import type { RateLimitDecision, RateLimiter, RateLimitPolicy } from "./ports.js";

/** Acima disso as janelas vencidas são descartadas, para a memória não crescer sem fim. */
const MAX_TRACKED_KEYS = 10_000;

type Window = { startedAt: number; count: number };

/**
 * Janela fixa em memória. Na Vercel cada instância tem a sua contagem, então o
 * limite real é por instância: segura rajadas de um cliente, não um ataque distribuído.
 */
export class FixedWindowRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, Window>();

  constructor(
    private readonly policy: RateLimitPolicy,
    private readonly clock: Clock = systemClock,
  ) {}

  async hit(key: string): Promise<RateLimitDecision> {
    const now = this.clock.now();
    const window = this.currentWindow(key, now);
    window.count++;
    if (window.count <= this.policy.limit) return { allowed: true };
    return { allowed: false, retryAfterS: Math.ceil((window.startedAt + this.policy.windowMs - now) / 1000) };
  }

  private currentWindow(key: string, now: number): Window {
    const existing = this.windows.get(key);
    if (existing && now - existing.startedAt < this.policy.windowMs) return existing;
    if (this.windows.size >= MAX_TRACKED_KEYS) this.dropExpired(now);
    const fresh = { startedAt: now, count: 0 };
    this.windows.set(key, fresh);
    return fresh;
  }

  private dropExpired(now: number): void {
    for (const [key, window] of this.windows) if (now - window.startedAt >= this.policy.windowMs) this.windows.delete(key);
  }
}
