import { profileCheck, profileMismatch } from "../domain/profileAccess";

describe("perfis separados", () => {
  it("conta de estabelecimento não entra no app pessoal; conta pessoal não entra no estabelecimento", () => {
    expect(profileMismatch("user", "company")).toMatch(/estabelecimento/);
    expect(profileMismatch(null, "company")).toMatch(/estabelecimento/);
    expect(profileMismatch("company", "user")).toMatch(/pessoal/);
    expect(profileMismatch("user", "user")).toBeNull();
    expect(profileMismatch("company", "company")).toBeNull();
    expect(profileMismatch("user", null)).toBeNull();
  });
  it("enquanto confere o perfil, avisa que está pendente", async () => {
    expect(profileCheck.pending).toBe(false);
    const seen = await profileCheck.run(async () => profileCheck.pending);
    expect(seen).toBe(true);
    expect(profileCheck.pending).toBe(false);
    await expect(profileCheck.run(async () => Promise.reject(new Error("x")))).rejects.toThrow("x");
    expect(profileCheck.pending).toBe(false);
  });
});
