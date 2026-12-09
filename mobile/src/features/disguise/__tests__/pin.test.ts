import { createHash } from "node:crypto";
import { initialCalc, press, type CalcState } from "../domain/calculator";
import { countsAsAttempt, derivePinHash, FAILURE_RESET_MS, failuresAfter, lockoutMs, MAX_LOCKOUT_MS, remainingWait, safeEqual } from "../domain/pin";

const sha256 = async (s: string) => createHash("sha256").update(s).digest("hex");

describe("PIN do disfarce", () => {
  it("gera hash diferente para sais diferentes e nunca contém o PIN", async () => {
    const a = await derivePinHash("4821", "sal-1", sha256, 50);
    const b = await derivePinHash("4821", "sal-2", sha256, 50);
    expect(a).not.toBe(b);
    expect(a).not.toContain("4821");
    expect(await derivePinHash("4821", "sal-1", sha256, 50)).toBe(a);
  });

  it("compara em tempo constante", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });

  it("bloqueia depois de 5 erros e dobra a espera, com teto de 2 min (issue #143)", () => {
    expect(lockoutMs(4)).toBe(0);
    expect(lockoutMs(5)).toBe(30_000);
    expect(lockoutMs(10)).toBe(60_000);
    expect(lockoutMs(15)).toBe(MAX_LOCKOUT_MS);
    expect(lockoutMs(500)).toBe(MAX_LOCKOUT_MS);
    expect(MAX_LOCKOUT_MS).toBe(120_000);
  });

  it("esquece erros antigos e não passa do teto se o relógio mudar", () => {
    expect(failuresAfter(4, 1000, 2000)).toBe(5);
    expect(failuresAfter(9, 0, FAILURE_RESET_MS + 1)).toBe(1);
    expect(remainingWait(10_000, 4_000)).toBe(6_000);
    expect(remainingWait(1_000, 4_000)).toBe(0);
    expect(remainingWait(Number.MAX_SAFE_INTEGER, 0)).toBe(MAX_LOCKOUT_MS);
  });

  it("só conta como tentativa o que tem o tamanho do código", () => {
    expect(countsAsAttempt(4, 4)).toBe(true);
    expect(countsAsAttempt(6, 4)).toBe(false);
    expect(countsAsAttempt(6, null)).toBe(true);
  });
});

describe("calculadora do disfarce", () => {
  const run = (keys: string[]) => keys.reduce<CalcState>((s, k) => press(s, k), initialCalc);

  it("faz contas de verdade", () => {
    expect(run(["1", "2", "+", "3", "="]).display).toBe("15");
    expect(run(["7", "÷", "2", "="]).display).toBe("3,5");
    expect(run(["5", "÷", "0", "="]).display).toBe("Erro");
    expect(run(["9", "-", "4", "×", "2", "="]).display).toBe("10");
    expect(run(["0", ",", "1", "+", "0", ",", "2", "="]).display).toBe("0,3");
  });

  it("acumula as teclas digitadas para conferir o código", () => {
    expect(run(["4", "8", "2", "1"]).typed).toBe("4821");
    expect(run(["4", "8", "+", "2", "1"]).typed).toBe("48+21");
    expect(run(["4", "8", "C", "2", "1"]).typed).toBe("21");
  });

  it("ignora vírgula repetida e teclas desconhecidas", () => {
    expect(run(["1", ",", ","]).display).toBe("1,");
    expect(run([",", "5"]).display).toBe("0,5");
    expect(press(initialCalc, "%")).toBe(initialCalc);
    expect(run(["=", "7"]).display).toBe("7");
  });
});
