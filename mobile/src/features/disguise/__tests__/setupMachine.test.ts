import { initialCalc, press, type CalcState } from "../domain/calculator";
import { currentChecked, saveFailed, setupKey, startSetup, type SetupState } from "../domain/setupMachine";
import { disguiseCodeProblem, isObviousCode, prettyCode } from "../domain/disguiseCode";

const calc = (keys: string[]) => keys.reduce<CalcState>((s, k) => press(s, k), initialCalc);
const type = (state: SetupState, keys: string) => [...keys].reduce<SetupState>((s, k) => setupKey(s, k)[0], state);

describe("código do disfarce", () => {
  it("aceita números e operadores", () => {
    for (const ok of ["2580", "4821", "12+12", "7×7÷7", "0,5-1", "2026", "1235", "10+20"]) expect(disguiseCodeProblem(ok)).toBeNull();
    expect(disguiseCodeProblem("7")).not.toBeNull();
    expect(disguiseCodeProblem("1234567890123")).not.toBeNull();
    expect(disguiseCodeProblem("++++")).not.toBeNull();
    expect(disguiseCodeProblem("12a4")).not.toBeNull();
  });

  it("aceita a partir de 2 dígitos e números repetidos", () => {
    for (const ok of ["25", "11", "1111", "99999", "1212", "123123", "+1+1", "12", "21"]) expect(disguiseCodeProblem(ok)).toBeNull();
  });

  it("recusa sequências de 3 ou mais dígitos (issue #143)", () => {
    for (const obvious of ["123", "1234", "4321", "6789", "98765"]) {
      expect(isObviousCode(obvious)).toBe(true);
      expect(disguiseCodeProblem(obvious)).toMatch(/adivinhar/);
    }
    for (const ok of ["1235", "2580", "12+12", "1221", "12", "1111"]) expect(isObviousCode(ok)).toBe(false);
  });

  it("recusa 190 e 180, que abrem o discador (issue #145)", () => {
    for (const dial of ["190", "180"]) expect(disguiseCodeProblem(dial)).toMatch(/discador/);
  });

  it("recusa número com zero à esquerda, que some do visor (issue #159)", () => {
    for (const bad of ["0304", "0123", "00+5", "12+05", "7×08"]) expect(disguiseCodeProblem(bad)).toMatch(/0/);
    for (const ok of ["0,58", "10+20", "3040", "5-0,5"]) expect(disguiseCodeProblem(ok)).toBeNull();
    // Ao digitar, a calculadora não mostra o zero: por isso a regra.
    expect(calc(["0", "3", "0", "4"]).display).toBe("304");
  });

  it("a mesma regra vale ao trocar o código", () => {
    const s = currentChecked(type(startSetup(true), "4821"), true, 0);
    const after = setupKey(type(s, "0304"), "=")[0];
    expect(after.step).toBe("create");
    expect(after.error).toMatch(/0/);
  });

  it("a calculadora guarda as teclas do código e continua fazendo a conta", () => {
    const s = calc(["1", "2", "+", "1", "2"]);
    expect(s.typed).toBe("12+12");
    expect(press(s, "=").display).toBe("24");
    expect(calc(["4", "C", "7", "×", "7"]).typed).toBe("7×7");
    expect(calc(["0", ",", "5"]).typed).toBe("0,5");
    expect(calc(["1", "=", "2"]).typed).toBe("2");
  });

  it("criar: digitar e repetir; salva sozinho quando bate", () => {
    let s = startSetup(false);
    s = type(s, "12+12");
    expect(s.entry).toBe("12+12");
    s = setupKey(s, "=")[0];
    expect(s.step).toBe("confirm");
    const [saving, effect] = setupKey(type(s, "12+12"), "=");
    expect(saving.step).toBe("saving");
    expect(effect).toEqual({ type: "save", code: "12+12" });
    expect(setupKey(saving, "5")[0]).toBe(saving);
    expect(saveFailed()).toMatchObject({ step: "create", error: expect.stringMatching(/salvar/) });
  });

  it("código curto ou repetição diferente mostram erro claro", () => {
    let s = setupKey(type(startSetup(false), "7"), "=")[0];
    expect(s.step).toBe("create");
    expect(s.error).toMatch(/pelo menos/);
    s = setupKey(type(s, "35"), "=")[0];
    s = setupKey(type(s, "1236"), "=")[0];
    expect(s.step).toBe("create");
    expect(s.error).toMatch(/não batem/);
    expect(setupKey(type(startSetup(false), "1"), "C")[0].entry).toBe("");
    expect(type(startSetup(false), "1234567890123").error).toMatch(/máximo/);
  });

  it("trocar: confere o código atual antes", () => {
    let s = type(startSetup(true), "1111");
    const [, effect] = setupKey(s, "=");
    expect(effect).toEqual({ type: "checkCurrent", code: "1111" });
    expect(setupKey(startSetup(true), "=")[1]).toBeNull();
    expect(currentChecked(s, false, 0).error).toBe("Código atual incorreto.");
    expect(currentChecked(s, false, 30_000).error).toMatch(/30 s/);
    s = currentChecked(s, true, 0);
    expect(s.step).toBe("create");
  });

  it("mostra o código com espaços para conferir", () => {
    expect(prettyCode("12+12")).toBe("12 + 12");
    expect(prettyCode("7×7÷7")).toBe("7 × 7 ÷ 7");
  });
});
