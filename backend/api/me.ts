import { authorize } from "../src/app/authorize.js";
import { requireServerServices } from "../src/app/container.js";
import { endpoint } from "../src/app/endpoint.js";
import { json, preflight, problem } from "../src/shared/http/response.js";

/** GET /api/me: confere o login no servidor e devolve o perfil. */
export const GET = endpoint(async (request) => {
  const uid = await authorize(request, "me");
  const profile = await requireServerServices().getProfile.execute(uid);
  return profile ? json(profile) : problem(404, "Perfil não encontrado");
});

export const OPTIONS = preflight;
