import { collection, doc, getDoc, getDocs, Timestamp } from "firebase/firestore";
import { firestoreAdminRepository, loadDecisions } from "@/features/admin/data/adminRepository";
import type { DecisionRecord } from "@/features/admin/domain/decision";
import { reviewSummary } from "@/features/reviews/data/reviewsRepository";
import { apiRequest } from "@/shared/api/client";
import { getFirebase } from "@/shared/firebase/client";
import type { Company } from "../domain/companies";
import type { OpsReport, OpsReviewStatus } from "../domain/ops";
import type { DraftModule, LibraryDraft, LibraryEntry, LibrarySummary, StaffProtocol } from "../domain/protocolDraft";

export type Trainee = { uid: string; version: number; score: number; completedAt: Date | null };
export type CompanyReport = { trainees: Trainee[]; reviews: { count: number; average: number | null } | null; decisions: DecisionRecord[] };

const LIBRARY = "/api/admin/training/publish";

/** Leituras e ações do painel de auditoria (regras: admins e pesquisadoras). */
export const researchRepository = {
  /** Registro de operações da equipe: falhas (API e app) e ações concluídas, 30 dias. */
  async ops(): Promise<OpsReport> {
    return apiRequest<OpsReport>("/api/admin/ops", { auth: true });
  },
  async reviewOpsEvent(eventId: string, status: Exclude<OpsReviewStatus, "open">): Promise<void> {
    await apiRequest("/api/admin/training/publish?action=ops-review", { method: "POST", auth: true, body: { eventId, status } });
  },
  async companies(): Promise<Company[]> {
    const lists = await Promise.all((["pending", "liberado", "bloqueado"] as const).map((s) => firestoreAdminRepository.list(s)));
    const points = lists.flat();
    const { db } = getFirebase();
    const cnpjs = await Promise.all(points.map((p) => getDoc(doc(db, "companies", p.id)).then((d) => (d.exists() ? String(d.data().cnpj ?? "") || null : null)).catch(() => null)));
    return points.map((p, i) => ({ ...p, cnpj: cnpjs[i] ?? null })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  },

  async report(pointId: string): Promise<CompanyReport> {
    const { db } = getFirebase();
    const [trainees, reviews, decisions] = await Promise.all([
      getDocs(collection(db, "points", pointId, "trainees"))
        .then((s) =>
          s.docs.map((d) => {
            const t = d.data();
            return { uid: d.id, version: Number(t.version ?? 0), score: Number(t.score ?? 0), completedAt: t.completedAt instanceof Timestamp ? t.completedAt.toDate() : null };
          }),
        )
        .catch(() => []),
      reviewSummary(pointId).catch(() => null),
      loadDecisions(pointId, 10).catch(() => []),
    ]);
    return { trainees, reviews, decisions };
  },

  async protocol(): Promise<StaffProtocol | null> {
    const { protocol } = await apiRequest<{ protocol: StaffProtocol | null }>("/api/admin/protocol", { auth: true });
    return protocol;
  },

  /** Biblioteca de protocolos: o publicado aparece como padrão. */
  async protocols(): Promise<LibrarySummary[]> {
    return (await apiRequest<{ protocols: LibrarySummary[] }>("/api/admin/protocols", { auth: true })).protocols;
  },
  async protocolEntry(id: string): Promise<LibraryEntry> {
    return (await apiRequest<{ protocol: LibraryEntry }>(`${LIBRARY}?action=protocol-entry&id=${encodeURIComponent(id)}`, { auth: true })).protocol;
  },
  async createProtocol(name: string, copyFrom?: string): Promise<LibraryEntry> {
    return (await apiRequest<{ protocol: LibraryEntry }>(`${LIBRARY}?action=protocol-create`, { method: "POST", auth: true, body: { name, ...(copyFrom ? { copyFrom } : {}) } })).protocol;
  },
  async saveProtocol(id: string, changes: { name?: string; description?: string; draft?: LibraryDraft }): Promise<LibraryEntry> {
    return (await apiRequest<{ protocol: LibraryEntry }>(`${LIBRARY}?action=protocol-update&id=${encodeURIComponent(id)}`, { method: "POST", auth: true, body: changes })).protocol;
  },
  async deleteProtocol(id: string): Promise<void> {
    await apiRequest(`${LIBRARY}?action=protocol-delete&id=${encodeURIComponent(id)}`, { method: "POST", auth: true, body: {} });
  },
  /** Torna padrão e publica nova versão da formação (os pontos ganham prazo para refazer). */
  async makeDefault(id: string, reviewNote: string): Promise<{ version: number }> {
    return apiRequest<{ version: number }>(`${LIBRARY}?action=protocol-default&id=${encodeURIComponent(id)}`, { method: "POST", auth: true, body: { reviewNote: reviewNote.trim() || null } });
  },

  /** Publica nova versão: os pontos recebem aviso e prazo para refazer. */
  async publish(current: StaffProtocol, modules: DraftModule[], reviewNote: string): Promise<void> {
    await apiRequest("/api/admin/training/publish", {
      method: "POST",
      auth: true,
      body: { graceDays: current.graceDays, reviewNote: reviewNote.trim() || null, modules },
    });
  },
};
