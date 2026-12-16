import { collection, doc, getDocs, Timestamp } from "firebase/firestore";
import { loadDecisions } from "@/features/admin/data/adminRepository";
import type { DecisionRecord } from "@/features/admin/domain/decision";
import { reviewSummary } from "@/features/reviews/data/reviewsRepository";
import { apiRequest } from "@/shared/api/client";
import { getFirebase } from "@/shared/firebase/client";
import type { CancellationDecision, SuspiciousCancellation } from "../domain/cancellations";
import type { OpsReport, OpsReviewStatus } from "../domain/ops";
import type { LibraryDraft, LibraryEntry, LibrarySummary } from "../domain/protocolDraft";

export type Trainee = { uid: string; version: number; score: number; completedAt: Date | null };
/** `failed`: alguma parte não carregou; zero e "não carregou" são coisas diferentes. */
export type CompanyReport = { failed: boolean; trainees: Trainee[] | null; reviews: { count: number; average: number | null } | null; decisions: DecisionRecord[] };

/** Publicar avisa todos os pontos antes de responder. */
const PUBLISH_TIMEOUT_MS = 60_000;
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
  async cancellations(): Promise<SuspiciousCancellation[]> {
    return (await apiRequest<{ cancellations: SuspiciousCancellation[] }>(`${LIBRARY}?action=cancellations`, { auth: true })).cancellations;
  },
  async reviewCancellation(id: string, status: CancellationDecision): Promise<void> {
    await apiRequest(`${LIBRARY}?action=cancellation-review`, { method: "POST", auth: true, body: { id, status } });
  },
  async report(pointId: string): Promise<CompanyReport> {
    const { db } = getFirebase();
    let failed = false;
    const lost = <T,>(value: T) => () => {
      failed = true;
      return value;
    };
    const [trainees, reviews, decisions] = await Promise.all([
      getDocs(collection(db, "points", pointId, "trainees"))
        .then((s) =>
          s.docs.map((d) => {
            const t = d.data();
            return { uid: d.id, version: Number(t.version ?? 0), score: Number(t.score ?? 0), completedAt: t.completedAt instanceof Timestamp ? t.completedAt.toDate() : null };
          }),
        )
        .catch(lost(null)),
      reviewSummary(pointId).catch(lost(null)),
      loadDecisions(pointId, 10).catch(lost([])),
    ]);
    return { failed, trainees, reviews, decisions };
  },

  /** Biblioteca de protocolos: quais estão no ar e em que versão. */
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
  /**
   * Publica ou relança como versão nova: os pontos são avisados e têm 48 h para fazer.
   * requestId: tentar de novo o mesmo pedido não publica duas vezes. expectedVersion: a versão que estava na tela.
   */
  async publishProtocol(id: string, input: { reviewNote: string; expectedVersion: number | null; requestId: string }): Promise<{ version: number }> {
    return apiRequest<{ version: number }>(`${LIBRARY}?action=protocol-publish&id=${encodeURIComponent(id)}`, {
      method: "POST",
      auth: true,
      idempotencyKey: input.requestId,
      timeoutMs: PUBLISH_TIMEOUT_MS,
      body: { reviewNote: input.reviewNote.trim() || null, expectedVersion: input.expectedVersion },
    });
  },
  /** Tira do ar um protocolo adicional; o que foi concluído fica no histórico dos pontos. */
  async retireProtocol(id: string): Promise<void> {
    await apiRequest(`${LIBRARY}?action=protocol-retire&id=${encodeURIComponent(id)}`, { method: "POST", auth: true, body: {} });
  },
};
