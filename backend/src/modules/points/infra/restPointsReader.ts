import { publicConfig } from "../../../shared/config.js";
import { APPROVED_STATUS, MAX_APPROVED_POINTS, toApprovedPoint, type ApprovedPoint } from "../point.js";
import type { PointsReader } from "../ports.js";

type RestValue = Record<string, unknown>;
type RestDocument = { name: string; fields?: Record<string, RestValue> };

/** Converte os valores tipados da API REST do Firestore em valores simples. */
function decodeFields(fields: Record<string, RestValue> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    if ("stringValue" in value) out[key] = value.stringValue;
    else if ("integerValue" in value) out[key] = Number(value.integerValue);
    else if ("doubleValue" in value) out[key] = value.doubleValue;
    else if ("booleanValue" in value) out[key] = value.booleanValue;
    else if ("timestampValue" in value) out[key] = value.timestampValue;
    else if ("nullValue" in value) out[key] = null;
    else if ("mapValue" in value) out[key] = decodeFields((value.mapValue as { fields?: Record<string, RestValue> }).fields);
  }
  return out;
}

const documentId = (doc: RestDocument) => doc.name.slice(doc.name.lastIndexOf("/") + 1);

/**
 * Leitura pela API REST do Firestore, sem conta de serviço: passa pelas regras
 * de segurança do app, então só enxerga pontos aprovados.
 */
export class RestPointsReader implements PointsReader {
  async listApproved(): Promise<ApprovedPoint[]> {
    const { projectId, apiKey } = publicConfig();
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "points" }],
          where: { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: APPROVED_STATUS } } },
          limit: MAX_APPROVED_POINTS,
        },
      }),
    });
    if (!res.ok) throw new Error(`Firestore REST respondeu ${res.status}`);
    const rows = (await res.json()) as { document?: RestDocument }[];
    return rows.flatMap(({ document }) => {
      const point = document ? toApprovedPoint(documentId(document), decodeFields(document.fields)) : null;
      return point ? [point] : [];
    });
  }
}
