import type { PublicProtocol } from "./protocol.js";
import { GRACE_MS, type PersonTraining, type PointTraining } from "./status.js";

/** O protocolo em training/current: o que os apps antigos conhecem e que nunca sai do ar. */
export const MAIN_PROTOCOL_ID = "padrao";
export const MAIN_PROTOCOL_NAME = "Formação básica";

/** Uma formação concluída: protocolo e versão. O histórico guarda todas. */
export type Completion = PersonTraining & { protocolId: string; name: string };

type Published = Pick<PublicProtocol, "id" | "version" | "publishedAt">;

/** A conclusão mais nova de cada protocolo, numa passada. */
export function latestByProtocol(completions: readonly Completion[]): Map<string, Completion> {
  const latest = new Map<string, Completion>();
  for (const c of completions) if ((latest.get(c.protocolId)?.version ?? 0) < c.version) latest.set(c.protocolId, c);
  return latest;
}

/** Protocolos publicados cuja versão de agora falta. As versões antigas nunca são exigidas. */
export function pendingProtocols<P extends Published>(published: readonly P[], completions: readonly Completion[]): P[] {
  const latest = latestByProtocol(completions);
  return published.filter((p) => (latest.get(p.id)?.version ?? 0) < p.version);
}

/** Selo de quem está com tudo em dia: versão do principal, conclusão mais recente e média das notas. */
function seal(published: readonly Published[], completions: readonly Completion[]): PointTraining | null {
  const latest = latestByProtocol(completions);
  const done = published.flatMap((p) => latest.get(p.id) ?? []);
  if (done.length === 0) return null;
  return {
    version: (latest.get(MAIN_PROTOCOL_ID) ?? done[0]!).version,
    completedAt: Math.max(...done.map((c) => c.completedAt)),
    score: Math.round(done.reduce((sum, c) => sum + c.score, 0) / done.length),
    dueAt: null,
  };
}

/**
 * O selo que o ponto deve ter agora (points/{uid}.training), de que o mapa depende.
 * - Nada pendente: em dia, sem prazo.
 * - Pendente e já tinha selo: mantém o selo com o prazo de 48 h; prazo que já corria não recomeça.
 * - Pendente e nunca teve selo (ponto novo): sem selo até concluir as versões de agora.
 */
export function expectedSeal(current: PointTraining | null, published: readonly Published[], completions: readonly Completion[]): PointTraining | null {
  if (published.length === 0) return current;
  const pending = pendingProtocols(published, completions);
  if (pending.length === 0) return seal(published, completions) ?? current;
  if (!current) return null;
  return { ...current, dueAt: current.dueAt ?? Math.min(...pending.map((p) => p.publishedAt)) + GRACE_MS };
}
