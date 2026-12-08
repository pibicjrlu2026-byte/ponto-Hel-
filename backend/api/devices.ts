import { verifyIdToken } from "../src/http/auth.js";
import { privateServices } from "../src/http/container.js";
import { json, preflight, problem, readJson } from "../src/http/response.js";

/** POST /api/devices { deviceId, platform, token }: registra o token de push do aparelho. */
export async function POST(request: Request): Promise<Response> {
  const auth = await verifyIdToken(request);
  if (!auth) return problem(401, "Login necessário");
  const s = privateServices();
  if (!s) return problem(503, "Serviço não configurado", { configured: false });
  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return problem(400, "JSON inválido");
  }
  return (await s.registerDevice.execute(auth.uid, body)) ? json({ ok: true }) : problem(422, "deviceId, platform ou token inválidos");
}

/** DELETE /api/devices?deviceId=...: remove o aparelho (logout). */
export async function DELETE(request: Request): Promise<Response> {
  const auth = await verifyIdToken(request);
  if (!auth) return problem(401, "Login necessário");
  const s = privateServices();
  if (!s) return problem(503, "Serviço não configurado", { configured: false });
  const deviceId = new URL(request.url).searchParams.get("deviceId") ?? "";
  if (!/^[A-Za-z0-9_.:-]{4,128}$/.test(deviceId)) return problem(422, "deviceId inválido");
  await s.repos.remove(auth.uid, deviceId);
  return json({ ok: true });
}

export const OPTIONS = preflight;
