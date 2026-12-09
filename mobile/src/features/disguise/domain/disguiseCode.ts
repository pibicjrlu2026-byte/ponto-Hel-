export const OPERATORS = ["+", "-", "×", "÷"] as const;
export type Operator = (typeof OPERATORS)[number];

/** Teclas que podem fazer parte do código do disfarce. */
export const CODE_KEYS = /^[0-9+\-×÷,]$/;
export const CODE_MIN = 4;
export const CODE_MAX = 12;
export const TOO_LONG_MESSAGE = `Use no máximo ${CODE_MAX} teclas.`;

/**
 * Número que começa com 0 seguido de outro dígito ("0304", "12+05"): a
 * calculadora esconde o zero à esquerda, como qualquer calculadora, e ela não
 * veria o código inteiro ao digitar (issue #159). "0,5" continua valendo.
 */
const LEADING_ZERO = /(^|[+\-×÷])0\d/;

/** Só a mesma tecla, ou um pedaço repetido: "1111", "1212", "123123". */
function isRepeated(code: string): boolean {
  for (let size = 1; size <= code.length / 2; size++) {
    if (code.length % size === 0 && code.slice(0, size).repeat(code.length / size) === code) return true;
  }
  return false;
}

/** Dígitos em sequência, para cima ou para baixo: "1234", "6789", "9876". */
function isRun(code: string): boolean {
  if (!/^\d+$/.test(code)) return false;
  const steps = new Set([...code].slice(1).map((d, i) => Number(d) - Number(code[i])));
  return steps.size === 1 && (steps.has(1) || steps.has(-1));
}

/** Códigos que qualquer pessoa tentaria primeiro (issue #143). */
export const isObviousCode = (code: string): boolean => isRepeated(code) || isRun(code);

/**
 * Código do disfarce: de 4 a 12 teclas da calculadora, com números e, se
 * quiser, operadores (ex.: "2580", "12+12", "7×7÷7"). Recusa os óbvios
 * ("1111", "1234") e números com zero à esquerda, que somem do visor.
 * A proteção vem do hash com sal e da espera depois de erros.
 */
export function disguiseCodeProblem(code: string): string | null {
  if (code.length < CODE_MIN) return `Use pelo menos ${CODE_MIN} teclas.`;
  if (code.length > CODE_MAX) return TOO_LONG_MESSAGE;
  if (![...code].every((k) => CODE_KEYS.test(k))) return "Use só números, operadores (+ − × ÷) e vírgula.";
  if (!/\d/.test(code)) return "Inclua pelo menos um número.";
  if (LEADING_ZERO.test(code)) return "Não comece um número com 0: a calculadora não mostra esse zero.";
  if (isObviousCode(code)) return "Código fácil de adivinhar. Misture outros números.";
  return null;
}

/** "12 + 12" fica mais legível que "12+12" na hora de conferir. */
export function prettyCode(code: string): string {
  return code.replace(/([+\-×÷])/g, " $1 ").replace(/\s+/g, " ").trim();
}

/** Para o leitor de tela soletrar o código tecla por tecla. */
export const spelled = (code: string) => code.split("").join(" ");
