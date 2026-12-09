import { FieldValue, Timestamp, type DocumentData, type Firestore } from "firebase-admin/firestore";
import { parsePointTraining, type ProtocolVersionInfo } from "../../training/status.js";
import type { InsightsSource, UsageCounter, UsageEvent } from "../ports.js";
import type { AlertRecord, PointRecord, PointStatus, ReviewRecord, ShopRecord, TrainingResultRecord, UsabilityProfile, UsabilityRecord, UsageRecord } from "../records.js";

const millis = (v: unknown): number | null => (v instanceof Timestamp ? v.toMillis() : null);
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const POINT_STATUSES: readonly string[] = ["pending", "liberado", "bloqueado"];
const SHOP_STATUSES: readonly string[] = ["pending", "validated", "rejected"];
const PROFILES: readonly string[] = ["usuaria", "estabelecimento", "estudante"];
/** points/{id}/sub/{doc} → id. */
const parentPointId = (path: string) => path.split("/")[1] ?? "";

/** O ID do alerta é `${chave do pedido}_${uid do destinatário}`; o uid não tem "_". */
export const requestKeyOf = (alertId: string) => (alertId.includes("_") ? alertId.slice(0, alertId.lastIndexOf("_")) : alertId);

/**
 * Lê as coleções com o Admin SDK e copia só os campos de records.ts. Nome,
 * telefone, endereço, CNPJ, observações e uids de pessoas ficam no banco.
 * O volume do MVP (dezenas de pontos, centenas de testadores) cabe numa leitura.
 */
export class FirestoreInsightsSource implements InsightsSource {
  constructor(private readonly db: Firestore) {}

  async points(): Promise<PointRecord[]> {
    const [points, decisions] = await Promise.all([this.db.collection("points").get(), this.db.collectionGroup("decisions").get()]);
    const accredited = new Map<string, number>();
    for (const d of decisions.docs) {
      const at = millis(d.get("at"));
      const id = parentPointId(d.ref.path);
      if (d.get("status") === "liberado" && at !== null && at > (accredited.get(id) ?? -Infinity)) accredited.set(id, at);
    }
    return points.docs.flatMap((d): PointRecord[] => {
      const p = d.data() as DocumentData;
      const lat = num(p.lat);
      const lng = num(p.lng);
      if (lat === null || lng === null) return [];
      return [
        {
          id: d.id,
          status: (POINT_STATUSES.includes(p.status) ? p.status : "pending") as PointStatus,
          activity: text(p.activity),
          lat,
          lng,
          territory: text(p.territory),
          createdAt: millis(p.createdAt),
          accreditedAt: p.status === "liberado" ? (accredited.get(d.id) ?? null) : null,
          training: parsePointTraining(p.training),
        },
      ];
    });
  }

  async mappedShops(): Promise<ShopRecord[]> {
    const snap = await this.db.collection("mappedShops").get();
    return snap.docs.flatMap((d): ShopRecord[] => {
      const s = d.data() as DocumentData;
      const lat = num(s.lat);
      const lng = num(s.lng);
      if (lat === null || lng === null) return [];
      return [
        {
          status: (SHOP_STATUSES.includes(s.status) ? s.status : "pending") as ShopRecord["status"],
          shopType: text(s.shopType) ?? "outro",
          neighborhood: text(s.neighborhood),
          hours: text(s.hours) ?? "nao_sei",
          staff: text(s.staff) ?? "",
          womenOnStaff: text(s.womenOnStaff) ?? "nao_sei",
          adhesion: num(s.adhesion) ?? 0,
          lat,
          lng,
          territory: text(s.territory),
          visitedAt: millis(s.visitedAt),
          pointId: text(s.pointUid),
        },
      ];
    });
  }

  async alerts(): Promise<AlertRecord[]> {
    const snap = await this.db.collection("alerts").get();
    return snap.docs.map((d) => {
      const a = d.data() as DocumentData;
      const toType = a.toType === "company" || a.toType === "contact" ? a.toType : null;
      return {
        requestKey: requestKeyOf(d.id),
        toType,
        // Anonimizado guarda pointId; o original, toUid (que só é ponto se toType = company).
        pointId: text(a.pointId) ?? (toType === "company" ? text(a.toUid) : null),
        createdAt: millis(a.createdAt),
        createdMonth: text(a.createdMonth),
        lat: num(a.lat),
        lng: num(a.lng),
        status: text(a.status),
        outcomeType: text(a.outcomeType),
        acknowledgedAt: millis(a.acknowledgedAt),
        closedAt: millis(a.closedAt),
        minutesToClose: num(a.minutesToClose),
      };
    });
  }

  async reviews(): Promise<ReviewRecord[]> {
    const snap = await this.db.collectionGroup("reviews").get();
    return snap.docs.flatMap((d): ReviewRecord[] => {
      const rating = num(d.get("rating"));
      return rating === null ? [] : [{ pointId: parentPointId(d.ref.path), rating, createdAt: millis(d.get("createdAt")) }];
    });
  }

  async trainingResults(): Promise<TrainingResultRecord[]> {
    // Sem filtro na consulta para não exigir índice de grupo em trainingEvents.type.
    const snap = await this.db.collectionGroup("trainingEvents").get();
    return snap.docs.flatMap((d): TrainingResultRecord[] => {
      const type = d.get("type");
      const at = millis(d.get("at"));
      return (type === "concluida" || type === "reprovada") && at !== null ? [{ pointId: parentPointId(d.ref.path), type, at }] : [];
    });
  }

  async usability(): Promise<UsabilityRecord[]> {
    const snap = await this.db.collection("usabilitySurveys").get();
    return snap.docs.flatMap((d): UsabilityRecord[] => {
      const u = d.data() as DocumentData;
      if (!PROFILES.includes(u.profile) || !Array.isArray(u.answers)) return [];
      return [{ profile: u.profile as UsabilityProfile, appVersion: text(u.appVersion), answers: u.answers.map(Number), territory: text(u.territory), createdAt: millis(u.createdAt) }];
    });
  }

  async usage(): Promise<UsageRecord[]> {
    const snap = await this.db.collection("usageDaily").get();
    return snap.docs.flatMap((d): UsageRecord[] => {
      const u = d.data() as DocumentData;
      const day = text(u.day);
      const territory = text(u.territory);
      return day && territory ? [{ day, territory, mapOpens: num(u.mapOpens) ?? 0, routesStarted: num(u.routesStarted) ?? 0 }] : [];
    });
  }

  async currentProtocol(): Promise<ProtocolVersionInfo | null> {
    const doc = await this.db.doc("training/current").get();
    if (!doc.exists) return null;
    const version = num(doc.get("version"));
    const publishedAt = millis(doc.get("publishedAt"));
    return version === null || publishedAt === null ? null : { version, publishedAt, graceDays: num(doc.get("graceDays")) ?? 0 };
  }
}

/** usageDaily/{dia}_{território}: só números, gravados pelo servidor. */
export class FirestoreUsageCounter implements UsageCounter {
  constructor(private readonly db: Firestore) {}

  async increment(day: string, territory: string, event: UsageEvent): Promise<void> {
    await this.db.doc(`usageDaily/${day}_${territory}`).set({ day, territory, [event]: FieldValue.increment(1) }, { merge: true });
  }
}
