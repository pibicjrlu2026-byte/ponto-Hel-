import { publicServices } from "../../src/http/container.js";
import { json, preflight, problem, PUBLIC_CACHE } from "../../src/http/response.js";

/** GET /api/points/{id}: um ponto aprovado (para o QR code do selo, issue #70). */
export async function GET(request: Request): Promise<Response> {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return problem(404, "Ponto não encontrado");
  try {
    const point = (await publicServices().listPoints.execute(null, null, 500)).find((p) => p.id === id);
    return point ? json({ point }, { cache: PUBLIC_CACHE, request }) : problem(404, "Ponto não encontrado");
  } catch {
    return problem(503, "Não foi possível consultar o ponto agora");
  }
}

export const OPTIONS = preflight;
