export type CalcState = { display: string; acc: number | null; op: Op | null; fresh: boolean; typed: string };
export type Op = "+" | "-" | "×" | "÷";

export const initialCalc: CalcState = { display: "0", acc: null, op: null, fresh: true, typed: "" };

function apply(a: number, b: number, op: Op): number {
  switch (op) {
    case "+": return a + b;
    case "-": return a - b;
    case "×": return a * b;
    case "÷": return b === 0 ? NaN : a / b;
  }
}

function format(n: number): string {
  if (!Number.isFinite(n)) return "Erro";
  return String(Math.round(n * 1e10) / 1e10).replace(".", ",");
}

const parse = (s: string) => Number(s.replace(",", "."));

/**
 * Calculadora de verdade, usada como disfarce. `typed` guarda os dígitos
 * digitados desde o último "=" ou "C", para conferir o PIN sem mudar o visual.
 */
export function press(state: CalcState, key: string): CalcState {
  if (/^\d$/.test(key)) {
    const display = state.fresh || state.display === "0" ? key : state.display + key;
    return { ...state, display, fresh: false, typed: (state.typed + key).slice(-12) };
  }
  if (key === ",") {
    if (state.fresh) return { ...state, display: "0,", fresh: false };
    return state.display.includes(",") ? state : { ...state, display: state.display + "," };
  }
  if (key === "C") return initialCalc;
  if (key === "+" || key === "-" || key === "×" || key === "÷") {
    const current = parse(state.display);
    const acc = state.acc !== null && state.op && !state.fresh ? apply(state.acc, current, state.op) : current;
    return { ...state, acc, op: key, display: format(acc), fresh: true };
  }
  if (key === "=") {
    if (state.acc === null || !state.op) return { ...state, fresh: true, typed: "" };
    const result = apply(state.acc, parse(state.display), state.op);
    return { display: format(result), acc: null, op: null, fresh: true, typed: "" };
  }
  return state;
}
