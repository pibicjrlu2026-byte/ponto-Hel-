import { requireServerServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { requireCronSecret } from "../../src/shared/http/cronAuth.js";
import { json } from "../../src/shared/http/response.js";

/**
 * GET /api/cron/retention: rotina diária de retenção (LGPD, issue #77), disparada
 * pelo Vercel Cron (vercel.json). Anonimiza alertas com mais de 12 meses e apaga
 * a última localização parada há mais de 24 h, os registros de envio antigos e
 * os convites vencidos.
 * Responde só contagens, nunca dados. 500 quando alguma etapa falhou.
 */
export const GET = endpoint(async (request) => {
  requireCronSecret(request);
  const report = await requireServerServices().applyRetention.execute();
  return json(report, { status: report.failed.length ? 500 : 200 });
});
