import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import { readPointEdit } from "../../accreditation/pointEdit.js";
import { parseSchedule } from "../../points/point.js";
import { parsePointTraining, trainingBadge } from "../../training/status.js";
import { isPersistedPoint } from "../pointAdmin.js";
import { HOURS, SHOP_TYPES, type HoursType, type PointRecord, type Registration, type RegistryStore, type ShopType, type Staff, type VisitRecord, type Women } from "../registry.js";

/** Teto de leitura por coleção: o projeto atua em bairros, muito abaixo disso. */
const MAX_DOCS = 2000;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const STAFF_RANGES: readonly unknown[] = ["1", "2a5", "6mais"];
const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : null);
const coords = (d: Record<string, unknown>) => (typeof d.lat === "number" && typeof d.lng === "number" ? { lat: d.lat, lng: d.lng } : null);

function toVisit(id: string, d: Record<string, unknown>, contact: Record<string, unknown>): VisitRecord {
  return {
    id,
    name: str(d.shopName) ?? "",
    shopType: (String(d.shopType) in SHOP_TYPES ? d.shopType : "outro") as ShopType,
    hours: (String(d.hours) in HOURS ? d.hours : "nao_sei") as HoursType,
    schedule: parseSchedule(d.schedule),
    hoursText: str(d.hoursText),
    staff: (str(d.staff) ?? "1") as Staff,
    womenOnStaff: (str(d.womenOnStaff) ?? "nao_sei") as Women,
    adhesion: Number(d.adhesion ?? 1),
    address: str(d.address) ?? "",
    neighborhood: str(d.neighborhood),
    phone: str(contact.phone),
    email: str(d.shopEmail),
    cnpj: str(contact.cnpj),
    notes: str(d.notes),
    coordinates: coords(d),
    accuracy: typeof d.accuracy === "number" ? d.accuracy : null,
    visitedAt: ms(d.visitedAt) ?? 0,
    createdBy: str(d.createdBy) ?? "",
    createdByName: str(d.createdByName) ?? "Equipe",
    createdAt: ms(d.createdAt) ?? ms(d.visitedAt) ?? 0,
    status: d.status === "validated" || d.status === "rejected" ? d.status : "pending",
    rejectReason: str(d.rejectReason),
    validatedByName: str(d.validatedByName),
    validatedAt: ms(d.validatedAt),
    pointUid: str(d.pointUid),
    inviteCode: str(d.inviteCode),
  };
}

/**
 * mappedShops guarda o cadastro; CNPJ e telefone ficam em
 * mappedShops/{id}/private/contact, que as regras negam a todo app: só a API lê.
 */
export class FirestoreRegistryStore implements RegistryStore {
  constructor(private readonly db: Firestore) {}

  async personName(uid: string) {
    return str((await this.db.doc(`users/${uid}`).get()).get("name"));
  }

  async points(): Promise<PointRecord[]> {
    const now = Date.now();
    const snap = await this.db.collection("points").limit(MAX_DOCS).get();
    return snap.docs.filter((doc) => isPersistedPoint(doc.data())).map((doc) => {
      const d = doc.data();
      return { id: doc.id, name: str(d.name) ?? "", activity: str(d.activity) ?? "", address: str(d.address) ?? "", phone: str(d.phone), hours: str(d.hours) ?? "", schedule: parseSchedule(d.schedule), cnpj: str(d.cnpj), coordinates: coords(d), status: d.status === "liberado" || d.status === "bloqueado" ? d.status : "pending", onMap: d.status === "liberado" && trainingBadge(parsePointTraining(d.training), now) !== null, employeeCountRange: STAFF_RANGES.includes(d.employeeCountRange) ? (d.employeeCountRange as Staff) : null, resubmitted: ms(d.resubmittedAt) !== null, edit: readPointEdit(d.pendingEdit, ms), createdAt: ms(d.createdAt) };
    });
  }

  async visits(): Promise<VisitRecord[]> {
    const snap = await this.db.collection("mappedShops").limit(MAX_DOCS).get();
    if (!snap.docs.length) return [];
    const contacts = await this.db.getAll(...snap.docs.map((d) => this.db.doc(`mappedShops/${d.id}/private/contact`)));
    return snap.docs.map((d, i) => toVisit(d.id, d.data(), contacts[i]?.data() ?? {}));
  }

  async existing(id: string) {
    const snap = await this.db.doc(`mappedShops/${id}`).get();
    return snap.exists ? { createdBy: String(snap.get("createdBy") ?? "") } : null;
  }

  async create(v: Registration, by: { uid: string; name: string }, at: number, territory: string | null, pointUid: string | null) {
    const ref = this.db.doc(`mappedShops/${v.id}`);
    return this.db.runTransaction(async (tx) => {
      const current = await tx.get(ref);
      if (current.exists) return current.get("createdBy") === by.uid ? "exists" as const : "conflict" as const;
      tx.create(ref, {
        createdBy: by.uid,
        createdByName: by.name.slice(0, 80),
        shopName: v.name,
        shopType: v.shopType,
        hours: v.hours,
        ...(v.schedule ? { schedule: v.schedule } : {}),
        ...(v.hoursText ? { hoursText: v.hoursText } : {}),
        staff: v.staff,
        womenOnStaff: v.womenOnStaff,
        adhesion: v.adhesion,
        address: v.address,
        ...(v.neighborhood ? { neighborhood: v.neighborhood } : {}),
        ...(v.email ? { shopEmail: v.email } : {}),
        ...(v.notes ? { notes: v.notes } : {}),
        ...(v.coordinates ?? {}),
        ...(v.accuracy !== null ? { accuracy: v.accuracy } : {}),
        ...(territory ? { territory } : {}),
        ...(pointUid ? { pointUid } : {}),
        status: "pending",
        visitedAt: Timestamp.fromMillis(v.visitedAt),
        createdAt: Timestamp.fromMillis(at),
      });
      if (v.cnpj || v.phone) tx.create(ref.collection("private").doc("contact"), { ...(v.cnpj ? { cnpj: v.cnpj } : {}), ...(v.phone ? { phone: v.phone } : {}) });
      return "created" as const;
    });
  }

  async decideVisit(id: string, approved: boolean, by: { uid: string; name: string }, at: number, reason: string | null) {
    const ref = this.db.doc(`mappedShops/${id}`);
    return this.db.runTransaction(async (tx) => {
      const current = await tx.get(ref);
      if (!current.exists) return "not_found" as const;
      const status = current.get("status");
      if (status !== "pending" && !(status === "rejected" && approved)) return "already_decided" as const;
      tx.update(ref, { status: approved ? "validated" : "rejected", rejectReason: reason ?? FieldValue.delete(), validatedBy: by.uid, validatedByName: by.name.slice(0, 80), validatedAt: Timestamp.fromMillis(at) });
      return "done" as const;
    });
  }
}
