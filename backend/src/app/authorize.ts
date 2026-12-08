import { requireUser } from "../shared/http/auth.js";
import { enforceRateLimit } from "../shared/http/rateLimit.js";
import { rateLimiterFor, type RateLimitedRoute } from "./rateLimits.js";

/** Login obrigatório e limite de requisições por conta, nessa ordem. */
export async function authorize(request: Request, route: RateLimitedRoute): Promise<string> {
  const { uid } = await requireUser(request);
  await enforceRateLimit(rateLimiterFor(route), uid);
  return uid;
}
