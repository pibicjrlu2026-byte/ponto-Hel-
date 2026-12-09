import type { TrainingBadge, TrainingStatus } from "./types";

/** Maceió fica em UTC−3 o ano todo (sem horário de verão). */
const MACEIO_OFFSET_MS = -3 * 60 * 60 * 1000;

/** "DD/MM" no horário de Maceió, igual ao texto do push. */
export function formatDayMonth(iso: string): string {
  const local = new Date(Date.parse(iso) + MACEIO_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(local.getUTCDate())}/${pad(local.getUTCMonth() + 1)}`;
}

export type StatusTone = "attention" | "ok" | "warning";
export type StatusCardText = { tone: StatusTone; title: string; action: string };

/** O que o cartão da formação diz em cada situação. */
export function statusCardText(status: TrainingStatus): StatusCardText {
  switch (status.state) {
    case "nao_iniciada":
      return { tone: "attention", title: "Faça a formação para aparecer no mapa", action: "Fazer a formação" };
    case "em_dia": {
      const done = status.completed;
      const title = done ? `Formação em dia · v${done.version} · ${formatDayMonth(done.completedAt)}` : "Formação em dia";
      return { tone: "ok", title, action: "Rever a formação" };
    }
    case "atualizacao_pendente": {
      const when = status.dueAt ? ` até ${formatDayMonth(status.dueAt)}` : "";
      return { tone: "warning", title: `Nova versão do protocolo: conclua${when}`, action: "Fazer a atualização" };
    }
    case "vencida":
      return { tone: "attention", title: "Prazo vencido: conclua para voltar ao mapa", action: "Fazer a nova versão" };
  }
}

/** Texto do selo no mapa público. */
export function publicBadgeText(badge: TrainingBadge): string {
  return badge.status === "em_dia" ? "Ponto com formação em dia" : "Formação em atualização";
}

/** Linha sobre a formação de quem usa o app (a do ponto pode ter sido feita por outra pessoa). */
export function personalText(status: TrainingStatus, currentVersion: number): string | null {
  if (status.mine === undefined) return null;
  const mine = status.mine;
  if (!mine) return "Você ainda não fez a sua formação.";
  if (mine.version < currentVersion) return `Sua formação é da v${mine.version}: faça a versão nova.`;
  return `Sua formação: em dia · v${mine.version} · ${formatDayMonth(mine.completedAt)}`;
}

export type HomeTrainingCard = StatusCardText & {
  /** Linha sobre a formação de quem usa o app (equipe), ou null. */
  detail: string | null;
  /** Vai para o topo do início: falta fazer (ou atualizar) a formação. */
  first: boolean;
};

/**
 * Cartão da formação no início do ponto (issue #150). A dona vê a situação do
 * ponto; quem é da equipe vê também a própria formação, que vale por pessoa.
 */
export function homeTrainingCard(status: TrainingStatus, currentVersion: number): HomeTrainingCard {
  const card = statusCardText(status);
  const detail = personalText(status, currentVersion);
  if (status.role === "staff") {
    const mine = status.mine;
    const pending = !mine || mine.version < currentVersion;
    return {
      ...card,
      tone: pending ? "attention" : card.tone,
      action: pending ? "Fazer a minha formação" : "Rever a formação",
      detail,
      first: pending,
    };
  }
  return { ...card, detail, first: status.state !== "em_dia" };
}
