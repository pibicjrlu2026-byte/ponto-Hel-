export const OPERATORS = ["+", "-", "×", "÷"] as const;
export type Operator = (typeof OPERATORS)[number];

/** Teclas que podem fazer parte do código do disfarce. */
export const CODE_KEYS = /^[0-9+\-×÷,]$/;
export const CODE_MIN = 4;
export const CODE_MAX = 12;
export const TOO_LONG_MESSAGE = `Use no máximo ${CODE_MAX} teclas.`;

/**
 * Código do disfarce: de 4 a 12 teclas da calculadora. Vale qualquer
 * combinação, inclusive números repetidos ou em sequência e operadores
 * (ex.: "1111", "1234", "12+12", "7×7÷7"). A proteção vem do hash com sal e da
 * espera crescente depois de erros, não de regras que dificultam lembrar.
 */
export function disguiseCodeProblem(code: string): string | null {
  if (code.length < CODE_MIN) return `Use pelo menos ${CODE_MIN} teclas.`;
  if (code.length > CODE_MAX) return TOO_LONG_MESSAGE;
  if (![...code].every((k) => CODE_KEYS.test(k))) return "Use só números, operadores (+ − × ÷) e vírgula.";
  if (!/\d/.test(code)) return "Inclua pelo menos um número.";
  return null;
}

/** "12 + 12" fica mais legível que "12+12" na hora de conferir. */
export function prettyCode(code: string): string {
  return code.replace(/([+\-×÷])/g, " $1 ").replace(/\s+/g, " ").trim();
}

/** Para o leitor de tela soletrar o código tecla por tecla. */
export const spelled = (code: string) => code.split("").join(" ");
