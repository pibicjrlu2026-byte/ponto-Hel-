import { createSensitiveAccess, SENSITIVE_WINDOW_MS } from "../domain/sensitiveAccess";

describe("confirmação para contatos e alertas (issue #147)", () => {
  it("pede o código, vale por 2 min e zera quando o disfarce volta", () => {
    let now = 0;
    const access = createSensitiveAccess(() => now);
    expect(access.needsCode()).toBe(true);
    access.confirm();
    now = SENSITIVE_WINDOW_MS - 1;
    expect(access.needsCode()).toBe(false);
    now = SENSITIVE_WINDOW_MS;
    expect(access.needsCode()).toBe(true);
    access.confirm();
    access.reset();
    expect(access.needsCode()).toBe(true);
  });
});
