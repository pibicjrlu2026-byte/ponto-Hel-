import { requireServerServices } from "../../src/app/container.js";
import { endpoint } from "../../src/app/endpoint.js";
import { requireCronSecret } from "../../src/shared/http/cronAuth.js";
import { json } from "../../src/shared/http/response.js";
import { FirestoreOpsSink } from "../../src/shared/observability/firestoreOpsSink.js";
import { sanitizeMessage } from "../../src/shared/observability/opsLog.js";
import { opsSink } from "../../src/shared/observability/tracer.js";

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
  // Registro de operações: some depois de 30 dias.
  let opsEventsDeleted = 0;
  let opsFailed = false;
  const sink = opsSink();
  if (sink instanceof FirestoreOpsSink) {
    try {
      opsEventsDeleted = await sink.purgeExpired(new Date());
    } catch (e) {
      console.error("[retenção] falha em opsEvents", sanitizeMessage(e));
      opsFailed = true;
    }
  }
  return json({ ...report, opsEventsDeleted, opsFailed }, { status: report.failed.length || opsFailed ? 500 : 200 });
});
