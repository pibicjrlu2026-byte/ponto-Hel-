import { profileCheck, profileMismatch } from "../domain/profileAccess";

describe("perfis separados", () => {
  it("conta de estabelecimento não entra no app pessoal; conta pessoal não entra no estabelecimento", () => {
    expect(profileMismatch("user", "company")).toBe("Este documento não é de uma usuária. Tente entrar como Estabelecimento.");
    expect(profileMismatch(null, "company")).toMatch(/Tente entrar como Estabelecimento/);
    expect(profileMismatch("company", "user")).toBe("Este CPF não é de um estabelecimento. Tente entrar como Usuária.");
    // Nunca confirma que o documento está cadastrado como outro tipo de conta.
    for (const m of [profileMismatch("company", "user"), profileMismatch("user", "company"), profileMismatch("team", "user"), profileMismatch("user", "user", true)])
      expect(m).not.toMatch(/conta (é|está)|cadastrad|pessoal/i);
    expect(profileMismatch("user", "user")).toBeNull();
    expect(profileMismatch("company", "company")).toBeNull();
    expect(profileMismatch("user", null)).toBeNull();
    expect(profileMismatch("team", "user", true)).toBeNull();
    expect(profileMismatch("team", "user", false)).toMatch(/não é da equipe do projeto. Tente entrar como Usuária/);
    expect(profileMismatch("user", "user", true)).toMatch(/Tente entrar como Equipe/);
    expect(profileMismatch("team", "company")).toMatch(/Tente entrar como Estabelecimento/);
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
