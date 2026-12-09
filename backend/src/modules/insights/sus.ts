/**
 * System Usability Scale (Brooke, 1996): 10 afirmações de 1 (discordo
 * totalmente) a 5 (concordo totalmente). Itens ímpares são positivos e os pares,
 * negativos. Nota de 0 a 100; 68 é a média de referência da literatura.
 */
export const SUS_ITEMS = 10;
const MIN = 1;
const MAX = 5;
const SCALE = 2.5;

export const isSusAnswers = (answers: unknown): answers is number[] =>
  Array.isArray(answers) && answers.length === SUS_ITEMS && answers.every((a) => Number.isInteger(a) && a >= MIN && a <= MAX);

/** Nota SUS de 0 a 100, ou null se as respostas não forem 10 inteiros de 1 a 5. */
export function susScore(answers: unknown): number | null {
  if (!isSusAnswers(answers)) return null;
  const sum = answers.reduce((acc, a, i) => acc + (i % 2 === 0 ? a - MIN : MAX - a), 0);
  return sum * SCALE;
}
