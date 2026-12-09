import { publicConfig } from "../../../shared/config.js";
import { APPROVED_STATUS, MAX_APPROVED_POINTS, toApprovedPoint, type ApprovedPoint } from "../point.js";
import type { PointsReader } from "../ports.js";

type RestValue = Record<string, unknown>;
type RestDocument = { name: string; fields?: Record<string, RestValue> };

/** Converte os valores tipados da API REST do Firestore em valores simples. */
function decodeValue(value: RestValue): unknown {
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("nullValue" in value) return null;
  if ("mapValue" in value) return decodeFields((value.mapValue as { fields?: Record<string, RestValue> }).fields);
  // Listas (ex.: schedule, issue #179).
  if ("arrayValue" in value) return ((value.arrayValue as { values?: RestValue[] }).values ?? []).map(decodeValue);
  return undefined;
}

function decodeFields(fields: Record<string, RestValue> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    const decoded = decodeValue(value);
    if (decoded !== undefined) out[key] = decoded;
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
