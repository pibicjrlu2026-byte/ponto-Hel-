import { deviceModeFor, homeFor } from "@/features/onboarding/domain/appMode";
import { accountSlides, tourVersion } from "@/features/onboarding/domain/tour";
import { isTeam, teamKnown } from "../domain/team";

describe("equipe do projeto: terceiro tipo de usuário", () => {
  it("é equipe a conta pessoal com acesso de pesquisadora ou admin; estabelecimento nunca", () => {
    expect(isTeam("user", false, "researcher")).toBe(true);
    expect(isTeam("user", true, "none")).toBe(true);
    expect(isTeam("user", false, "requested")).toBe(false);
    expect(isTeam("company", true, "researcher")).toBe(false);
  });

  it("só decide depois de conferir o perfil e o papel de pesquisadora", () => {
    expect(teamKnown("user", false, false, "researcher")).toBe(false);
    expect(teamKnown("user", false, true, "loading")).toBe(false);
    expect(teamKnown("user", false, true, "none")).toBe(true);
    expect(teamKnown("user", true, true, "loading")).toBe(true);
    expect(teamKnown("company", false, false, "loading")).toBe(true);
  });

  it("o início de pesquisadora/admin é o painel, sem mapa, e o aparelho fica sem disfarce", () => {
    expect(homeFor("company", true, "user", true, true)).toBe("team");
    expect(homeFor("company", true, "user", true, false, false)).toBe("loading");
    expect(homeFor("user", true, "user", true, false)).toBe("map");
    expect(deviceModeFor("user", true)).toBe("company");
    expect(deviceModeFor("user", false)).toBe("user");
  });

  it("pesquisadora usa o perfil pessoal e não tem tour ou login separados", () => {
    expect(accountSlides("user").map((s) => s.title)).toContain("Ponto Helô");
    expect(tourVersion("user")).toMatch(/^u/);
  });
});
