import { formatDayMonth } from "./statusText";
import type { ProtocolItem, TrainingView } from "./types";

/** Protocolos no ar, com os que faltam primeiro. A API anterior só manda um. */
export function protocolItems({ protocol, protocols, status }: TrainingView): ProtocolItem[] {
  const items = protocols ?? (protocol ? [{ protocol, pending: status?.state !== "em_dia", completed: status?.completed ?? null }] : []);
  return [...items].sort((a, b) => Number(b.pending) - Number(a.pending));
}

export const protocolKey = ({ protocol }: Pick<ProtocolItem, "protocol">): string => protocol.id ?? "";
export const protocolName = ({ protocol }: Pick<ProtocolItem, "protocol">): string => protocol.name ?? "Formação básica";

/** O que a pessoa já fez deste protocolo e o que falta. */
export function itemText({ protocol, pending, completed }: ProtocolItem): string {
  if (!completed) return "Ainda não feita.";
  if (pending) return `Você concluiu a v${completed.version}. Agora falta a v${protocol.version}.`;
  return `Concluída · v${completed.version} · ${formatDayMonth(completed.completedAt)}`;
}
