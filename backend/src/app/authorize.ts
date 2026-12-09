import { requireUser, type AuthenticatedUser } from "../shared/http/auth.js";
import { enforceRateLimit } from "../shared/http/rateLimit.js";
import { rateLimiterFor, type RateLimitedRoute } from "./rateLimits.js";

/** Login obrigatório e limite de requisições por conta, nessa ordem. */
export async function authorize(request: Request, route: RateLimitedRoute): Promise<string> {
  const { uid } = await requireUser(request);
  await enforceRateLimit(rateLimiterFor(route), uid);
  return uid;
}

/** Igual a authorize, mas devolve também quando foi o login (para ações que pedem senha recente). */
export async function authorizeUser(request: Request, route: RateLimitedRoute): Promise<AuthenticatedUser> {
  const user = await requireUser(request);
  await enforceRateLimit(rateLimiterFor(route), user.uid);
  return user;
}
