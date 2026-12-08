import { InviteError, inviteErrorMessage, normalizeInviteCode, randomInviteCode } from "../domain/invite";

describe("convite de contato", () => {
  it("gera código de convite no formato aceito pelas regras", () => {
    const code = randomInviteCode(new Uint8Array([0, 1, 2, 31, 32, 63, 200, 255]));
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });

  it("normaliza o código digitado e só mostra mensagens próprias", () => {
    expect(normalizeInviteCode("  abcd2345 ")).toBe("ABCD2345");
    expect(inviteErrorMessage(new InviteError("Código inválido."))).toBe("Código inválido.");
    expect(inviteErrorMessage(new Error("permission-denied: Missing or insufficient permissions"))).toBe("Código inválido ou vencido.");
  });
});
