import { resetReporter, shouldReport } from "../errorReporter";

describe("relato de falhas do app", () => {
  beforeEach(resetReporter);
  it("não repete a mesma falha em 1 minuto e para depois de 10 na sessão", () => {
    expect(shouldReport("a", 0)).toBe(true);
    expect(shouldReport("a", 30_000)).toBe(false);
    expect(shouldReport("a", 61_000)).toBe(true);
    for (let i = 0; i < 8; i++) expect(shouldReport(`k${i}`, 0)).toBe(true);
    expect(shouldReport("outra", 0)).toBe(false);
  });
});
