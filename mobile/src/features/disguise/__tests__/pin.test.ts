import { createHash } from "node:crypto";
import { initialCalc, press, type CalcState } from "../domain/calculator";
import { derivePinHash, lockoutMs, safeEqual } from "../domain/pin";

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

  it("bloqueia depois de 5 erros e dobra a espera", () => {
    expect(lockoutMs(4)).toBe(0);
    expect(lockoutMs(5)).toBe(30_000);
    expect(lockoutMs(10)).toBe(60_000);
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
