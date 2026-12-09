import {
  formatInviteExpiry,
  INVITE_CLOCK_MARGIN_MS,
  INVITE_TTL_MS,
  InviteError,
  inviteErrorMessage,
  inviteExpiresAt,
  inviteShareMessage,
  normalizeInviteCode,
  randomInviteCode,
} from "../domain/invite";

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

  it("mostra até quando o convite vale", () => {
    expect(inviteExpiresAt(1_000_000).getTime()).toBe(1_000_000 + INVITE_TTL_MS - INVITE_CLOCK_MARGIN_MS);
    expect(formatInviteExpiry(new Date(2026, 11, 10, 9, 5))).toBe("10/12 às 09:05");
  });

  it("compartilha um texto neutro, sem o nome do app nem pedido de ajuda", () => {
    const text = inviteShareMessage({ code: "ABCD2345", expiresAt: new Date(2026, 11, 10, 15, 30) });
    expect(text).toBe("Código: ABCD2345\nVale até 10/12 às 15:30.");
    expect(text).not.toMatch(/hel[oô]|ponto|ajuda|alerta|socorro/i);
  });
});
