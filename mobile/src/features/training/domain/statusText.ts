import type { TrainingBadge, TrainingStatus } from "./types";
import { currentTerritory } from "@/shared/config/territory";

/** "DD/MM" no fuso do território (issue #119), igual ao texto do push. */
export function formatDayMonth(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: currentTerritory().timeZone }).format(new Date(iso));
}

/** "DD/MM às HH:MM": o prazo é de 48 h, então a hora importa. */
export function formatDeadline(iso: string): string {
  const hour = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: currentTerritory().timeZone }).format(new Date(iso));
  return `${formatDayMonth(iso)} às ${hour}`;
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
      const when = status.dueAt ? ` até ${formatDeadline(status.dueAt)}` : "";
      return { tone: "warning", title: `Formação nova ou atualizada: conclua${when} para continuar no mapa`, action: "Fazer a formação" };
    }
    case "vencida":
      return { tone: "attention", title: "O prazo da formação venceu: conclua para voltar ao mapa", action: "Fazer a formação" };
  }
}

/** Texto do selo no mapa público. */
export function publicBadgeText(badge: TrainingBadge): string {
  return badge.status === "em_dia" ? "Ponto com formação em dia" : "Formação em atualização";
}

export type HomeTrainingCard = StatusCardText & {
  /** Vai para o topo do início: falta fazer (ou atualizar) a formação. */
  first: boolean;
};

/**
 * Cartão da formação no início do ponto (issue #150). A formação é da conta do
 * ponto (quem atende usa essa conta, issue #182).
 */
export function homeTrainingCard(status: TrainingStatus): HomeTrainingCard {
  return { ...statusCardText(status), first: status.state !== "em_dia" };
}
