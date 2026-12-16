/** O que um cartão mostra, na tela e na imagem baixada: uma descrição só para as duas. */
export type Slice = { id: string; label: string; count: number };
export type ChartBlock =
  | { kind: "trend"; style: "linha" | "colunas"; data: readonly Slice[]; unit: readonly [string, string]; summary?: string; color?: number; testID?: string }
  | { kind: "donut"; data: readonly Slice[]; /** Todas as categorias, para a cor não mudar com o filtro. */ order: readonly string[]; unit?: string; testID?: string }
  | { kind: "bars"; data: readonly Slice[]; share?: boolean; color?: number; testID?: string }
  | { kind: "meter"; label: string; value: number | null; max: number; text: string; mark?: { value: number; label: string }; testID?: string }
  | { kind: "numbers"; items: readonly { id: string; label: string; text: string }[] };

/** O que o "(?)" explica sobre um gráfico. */
export type ChartHelp = {
  /** O que é contado. */
  shows: string;
  /** Como interpretar. */
  read: string;
  /** O que quer dizer cada categoria. */
  terms?: readonly (readonly [string, string])[];
  /** De onde vêm os números. */
  source: string;
  /** O que o gráfico não diz. */
  care?: string;
};

/** "Pedidos por dia" → "ponto-helo-pedidos-por-dia.png". */
export const imageFileName = (title: string): string =>
  `ponto-helo-${title.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png`;

/** Quebra o texto em linhas que cabem na largura (largura média das letras: pouco mais de meia altura). */
export function wrapText(text: string, width: number, size: number): string[] {
  const limit = Math.max(1, Math.floor(width / (size * 0.54)));
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= limit) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
