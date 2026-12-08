import { initialCalc, press, type CalcState } from "../domain/calculator";
import { currentChecked, saveFailed, setupKey, startSetup, type SetupState } from "../domain/setupMachine";
import { disguiseCodeProblem, prettyCode } from "../domain/disguiseCode";

const calc = (keys: string[]) => keys.reduce<CalcState>((s, k) => press(s, k), initialCalc);
const type = (state: SetupState, keys: string) => [...keys].reduce<SetupState>((s, k) => setupKey(s, k)[0], state);

describe("código do disfarce", () => {
  it("aceita repetidos, sequências e operadores", () => {
    for (const ok of ["1111", "1234", "4321", "12+12", "7×7÷7", "0,5-1", "2026"]) expect(disguiseCodeProblem(ok)).toBeNull();
    expect(disguiseCodeProblem("12")).not.toBeNull();
    expect(disguiseCodeProblem("1234567890123")).not.toBeNull();
    expect(disguiseCodeProblem("++++")).not.toBeNull();
    expect(disguiseCodeProblem("12a4")).not.toBeNull();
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
    let s = setupKey(type(startSetup(false), "12"), "=")[0];
    expect(s.step).toBe("create");
    expect(s.error).toMatch(/pelo menos/);
    s = setupKey(type(s, "34"), "=")[0];
    s = setupKey(type(s, "1235"), "=")[0];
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
