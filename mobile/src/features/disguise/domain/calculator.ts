import { CODE_KEYS, CODE_MAX, OPERATORS, type Operator } from "./disguiseCode";

export type CalcState = { display: string; acc: number | null; op: Operator | null; fresh: boolean; typed: string };

export const initialCalc: CalcState = { display: "0", acc: null, op: null, fresh: true, typed: "" };

/** Casas decimais mostradas, para esconder erros de ponto flutuante como 0,1 + 0,2. */
const DISPLAY_PRECISION = 1e10;

function apply(a: number, b: number, op: Operator): number {
  switch (op) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "×":
      return a * b;
    case "÷":
      return b === 0 ? NaN : a / b;
  }
}

function format(n: number): string {
  if (!Number.isFinite(n)) return "Erro";
  return String(Math.round(n * DISPLAY_PRECISION) / DISPLAY_PRECISION).replace(".", ",");
}

const parse = (s: string) => Number(s.replace(",", "."));
const isOperator = (key: string): key is Operator => (OPERATORS as readonly string[]).includes(key);

function pressDigit(state: CalcState, key: string, typed: string): CalcState {
  const display = state.fresh || state.display === "0" ? key : state.display + key;
  return { ...state, display, fresh: false, typed };
}

function pressComma(state: CalcState, typed: string): CalcState {
  if (state.fresh) return { ...state, display: "0,", fresh: false, typed };
  return state.display.includes(",") ? { ...state, typed } : { ...state, display: state.display + ",", typed };
}

function pressOperator(state: CalcState, op: Operator, typed: string): CalcState {
  const current = parse(state.display);
  const acc = state.acc !== null && state.op && !state.fresh ? apply(state.acc, current, state.op) : current;
  return { ...state, acc, op, display: format(acc), fresh: true, typed };
}

function pressEquals(state: CalcState): CalcState {
  if (state.acc === null || !state.op) return { ...state, fresh: true, typed: "" };
  return { display: format(apply(state.acc, parse(state.display), state.op)), acc: null, op: null, fresh: true, typed: "" };
}

/**
 * Calculadora de verdade, usada como disfarce. `typed` guarda todas as teclas
 * (números, operadores e vírgula) desde o último "=" ou "C", para conferir o
 * código sem mudar o visual: "12+12" e "=" mostra 24 e abre o app.
 */
export function press(state: CalcState, key: string): CalcState {
  const typed = CODE_KEYS.test(key) ? (state.typed + key).slice(-CODE_MAX) : state.typed;
  if (/^\d$/.test(key)) return pressDigit(state, key, typed);
  if (key === ",") return pressComma(state, typed);
  if (key === "C") return initialCalc;
  if (isOperator(key)) return pressOperator(state, key, typed);
  if (key === "=") return pressEquals(state);
  return state;
}
