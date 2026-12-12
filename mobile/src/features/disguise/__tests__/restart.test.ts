import { HOW_IT_WORKS, NO_RECOVERY_NOTE, RESTART_HOLD_SECONDS } from "../domain/disguiseHelp";
import { NO_ACCOUNT_MESSAGE, restartErrorMessage, restartProblem } from "../domain/restart";

describe("esqueci o código (issue #144)", () => {
  it("avisa na criação que não há recuperação e explica como recomeçar", () => {
    expect(NO_RECOVERY_NOTE).toMatch(/não pode ser recuperado/);
    expect(HOW_IT_WORKS.message).toContain(`${RESTART_HOLD_SECONDS} segundos`);
    expect(HOW_IT_WORKS.message).toMatch(/CPF e senha/);
    expect(HOW_IT_WORKS.message).not.toMatch(/coação/);
    expect(HOW_IT_WORKS.message).toMatch(/190/);
  });

  it("confere CPF e senha antes de enviar e traduz os erros", () => {
    expect(restartProblem("123", "x")).toMatch(/CPF/);
    expect(restartProblem("529.982.247-25", "")).toMatch(/senha/);
    expect(restartProblem("529.982.247-25", "segredo1")).toBeNull();
    expect(restartErrorMessage({ code: "auth/invalid-credential" }, false)).toBe("CPF ou senha incorretos.");
    expect(restartErrorMessage(new Error("x"), true)).toBe(NO_ACCOUNT_MESSAGE);
  });
});
