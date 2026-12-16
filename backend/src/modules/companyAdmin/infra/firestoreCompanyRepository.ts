import { FieldPath, Timestamp, type Firestore } from "firebase-admin/firestore";
import type { CompanySummaryDTO, ICompanyRepository, PaginatedResponse } from "../contracts.js";

const millis = (v: unknown): number | null => v instanceof Timestamp ? v.toMillis() : null;
const asCompany = (id: string, d: FirebaseFirestore.DocumentData): CompanySummaryDTO => ({ id, name: String(d.name ?? ""), cnpj: typeof d.cnpj === "string" ? d.cnpj : null, activity: String(d.activity ?? ""), address: String(d.address ?? ""), phone: String(d.phone ?? ""), hours: String(d.hours ?? ""), lat: Number(d.lat ?? 0), lng: Number(d.lng ?? 0), status: d.status === "liberado" || d.status === "bloqueado" ? d.status : "pending", createdAt: millis(d.createdAt) === null ? null : new Date(millis(d.createdAt)!).toISOString() });

export class FirestoreCompanyRepository implements ICompanyRepository {
  constructor(private readonly db: Firestore) {}
  async list({ page, limit, status }: { page: number; limit: number; status?: string }): Promise<PaginatedResponse<CompanySummaryDTO>> {
    let query: FirebaseFirestore.Query = this.db.collection("points");
    if (status) query = query.where("status", "==", status);
    const [snapshot, count, pending, active, disabled] = await Promise.all([query.orderBy(FieldPath.documentId()).offset((page - 1) * limit).limit(limit).get(), query.count().get(), this.db.collection("points").where("status", "==", "pending").count().get(), this.db.collection("points").where("status", "==", "liberado").count().get(), this.db.collection("points").where("status", "==", "bloqueado").count().get()]);
    const total = count.data().count;
    return { items: snapshot.docs.map((d) => asCompany(d.id, d.data())), page, limit, total, pages: Math.ceil(total / limit), counts: { all: await this.db.collection("points").count().get().then((value) => value.data().count), pending: pending.data().count, liberado: active.data().count, bloqueado: disabled.data().count } };
  }
}
