import { FixedWindowRateLimiter } from "../shared/rateLimit/fixedWindowRateLimiter.js";
import type { RateLimiter, RateLimitPolicy } from "../shared/rateLimit/ports.js";

const MINUTE_MS = 60_000;

/**
 * Limites por pessoa (uid) ou, sem login, por IP. Folgados para o uso normal do
 * app: localização vai em lotes a cada ~30 s e o alerta é um toque.
 */
export const RATE_LIMITS = {
  alerts: { limit: 10, windowMs: MINUTE_MS },
  locations: { limit: 30, windowMs: MINUTE_MS },
  alertHistory: { limit: 20, windowMs: MINUTE_MS },
  route: { limit: 20, windowMs: MINUTE_MS },
  devices: { limit: 10, windowMs: MINUTE_MS },
  me: { limit: 30, windowMs: MINUTE_MS },
  safetyCode: { limit: 30, windowMs: MINUTE_MS },
  trainingSubmit: { limit: 10, windowMs: MINUTE_MS },
  trainingProgress: { limit: 30, windowMs: MINUTE_MS },
  trainingCheck: { limit: 60, windowMs: MINUTE_MS },
  trainingPublish: { limit: 5, windowMs: MINUTE_MS },
  pointDecision: { limit: 30, windowMs: MINUTE_MS },
  // Administração de contas: correções e links de senha (cada um fica no registro de auditoria).
  userAdmin: { limit: 30, windowMs: MINUTE_MS },
  adminInviteIssue: { limit: 5, windowMs: 15 * MINUTE_MS },
  insights: { limit: 20, windowMs: MINUTE_MS },
  usage: { limit: 30, windowMs: MINUTE_MS },
  // Recuperação de senha (issue #154): por IP e, sem dizer nada a quem pede, por CPF.
  passwordResetIp: { limit: 5, windowMs: MINUTE_MS },
  passwordResetCpf: { limit: 3, windowMs: 15 * MINUTE_MS },
  passwordResetConfirm: { limit: 10, windowMs: MINUTE_MS },
  recoveryEmail: { limit: 10, windowMs: MINUTE_MS },
  accountRegistration: { limit: 5, windowMs: 15 * MINUTE_MS },
  companyDocument: { limit: 10, windowMs: MINUTE_MS },
  // Confirmação do e-mail do estabelecimento (issue #181): consulta/confirmação por minuto e envios por hora.
  emailVerification: { limit: 10, windowMs: MINUTE_MS },
  emailVerificationSend: { limit: 5, windowMs: 60 * MINUTE_MS },
  // Coleta em campo: etapas dos comércios e convite por e-mail.
  fieldwork: { limit: 30, windowMs: MINUTE_MS },
  // Lista única de pontos (com páginas vizinhas pré-carregadas) e relatório.
  pointRegistry: { limit: 60, windowMs: MINUTE_MS },
  fieldworkInvite: { limit: 20, windowMs: 60 * MINUTE_MS },
  // Código de pesquisadora: poucas tentativas, para não dar para adivinhar.
  researcherCode: { limit: 5, windowMs: 15 * MINUTE_MS },
  // Rastreabilidade: erros que o app relata (por IP) e o registro que a equipe consulta.
  clientError: { limit: 10, windowMs: MINUTE_MS },
  opsLog: { limit: 30, windowMs: MINUTE_MS },
} satisfies Record<string, RateLimitPolicy>;

export type RateLimitedRoute = keyof typeof RATE_LIMITS;

const limiters = new Map<RateLimitedRoute, RateLimiter>();

export function rateLimiterFor(route: RateLimitedRoute): RateLimiter {
  let limiter = limiters.get(route);
  if (!limiter) {
    limiter = new FixedWindowRateLimiter(RATE_LIMITS[route]);
    limiters.set(route, limiter);
  }
  return limiter;
}
