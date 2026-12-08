import { verifyIdToken } from "../src/http/auth.js";
import { privateServices } from "../src/http/container.js";
import { json, preflight, problem } from "../src/http/response.js";

/** GET /api/me: confere o login no servidor e devolve o perfil. */
export async function GET(request: Request): Promise<Response> {
  const auth = await verifyIdToken(request);
  if (!auth) return problem(401, "Login necessário");
  const s = privateServices();
  if (!s) return problem(503, "Serviço não configurado", { configured: false });
  const profile = await s.repos.get(auth.uid);
  return profile ? json(profile) : problem(404, "Perfil não encontrado");
}

export const OPTIONS = preflight;
