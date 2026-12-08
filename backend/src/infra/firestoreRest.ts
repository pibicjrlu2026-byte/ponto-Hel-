/**
 * Leitura pública pela API REST do Firestore, sem conta de serviço: passa
 * pelas regras do app, então só enxerga pontos aprovados.
 */
import type { PointsReader } from "../domain/ports.js";
import { toPublicPoint, type PublicPoint } from "../domain/points.js";
import { publicConfig } from "./config.js";

type Value = Record<string, unknown>;
type RestDoc = { name: string; fields?: Record<string, Value> };

function plain(fields: Record<string, Value> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields ?? {})) {
    if ("stringValue" in v) out[k] = v.stringValue;
    else if ("integerValue" in v) out[k] = Number(v.integerValue);
    else if ("doubleValue" in v) out[k] = v.doubleValue;
    else if ("booleanValue" in v) out[k] = v.booleanValue;
    else if ("timestampValue" in v) out[k] = v.timestampValue;
  }
  return out;
}

export class RestPointsReader implements PointsReader {
  async listApproved(): Promise<PublicPoint[]> {
    const { projectId, apiKey } = publicConfig();
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "points" }],
          where: { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "liberado" } } },
          limit: 500,
        },
      }),
    });
    if (!res.ok) throw new Error(`Firestore ${res.status}`);
    const rows = (await res.json()) as { document?: RestDoc }[];
    return rows.flatMap((r) => {
      if (!r.document) return [];
      const id = r.document.name.slice(r.document.name.lastIndexOf("/") + 1);
      const p = toPublicPoint(id, plain(r.document.fields));
      return p ? [p] : [];
    });
  }
}
