import { canResetMode, gateAfterModeChange, gateAfterNewCode, gateOnBackground, homeFor, initialGate, isDisguised, locksOn, modeFromAccount, resolveMode } from "../domain/appMode";
import { MODE_SLIDES, nextStep, previousStep, stepPosition } from "../domain/tour";

describe("primeiro acesso e modo do aparelho", () => {
  it("sem modo e sem código: tour; instalação antiga com código vira usuária (nunca abre sem o código)", () => {
    expect(resolveMode(null, false)).toBeNull();
    expect(resolveMode(null, true)).toBe("user");
    expect(resolveMode("company", true)).toBe("company");
    expect(initialGate(null, false)).toBe("tour");
  });

  it("só a usuária tem disfarce: estabelecimento abre direto e não volta para a calculadora", () => {
    expect(initialGate("company", false)).toBe("open");
    expect(initialGate("user", false)).toBe("setup");
    expect(initialGate("user", true)).toBe("locked");
    expect(gateOnBackground("open", "user")).toBe("locked");
    expect(gateOnBackground("open", "company")).toBe("open");
    expect(gateOnBackground("setup", "user")).toBe("setup");
  });

  it("tranca também no estado inactive (recentes), não só em segundo plano (issue #140)", () => {
    expect(locksOn("background")).toBe(true);
    expect(locksOn("inactive")).toBe(true);
    expect(locksOn("active")).toBe(false);
    expect(isDisguised("user")).toBe(true);
    expect(isDisguised("company")).toBe(false);
    expect(isDisguised(null)).toBe(false);
  });

  it("login de usuária num celular de estabelecimento liga o disfarce na hora", () => {
    expect(gateAfterModeChange("open", "user", false)).toBe("setup");
    expect(gateAfterModeChange("open", "user", true)).toBe("open");
    expect(gateAfterModeChange("tour", "user", true)).toBe("locked");
    expect(gateAfterModeChange("tour", "company", false)).toBe("open");
  });

  it("só o celular do estabelecimento pode refazer o tour", () => {
    expect(canResetMode("company")).toBe(true);
    expect(canResetMode("user")).toBe(false);
    expect(canResetMode(null)).toBe(false);
  });

  it("tour: boas-vindas, escolha obrigatória, telas do modo e fim; voltar desfaz", () => {
    let step = nextStep({ kind: "welcome" }, null);
    expect(step).toEqual({ kind: "choice" });
    expect(nextStep({ kind: "choice" }, null)).toEqual({ kind: "choice" });
    step = nextStep({ kind: "choice" }, "company");
    expect(step).toEqual({ kind: "slide", mode: "company", index: 0 });
    if (step === "finish") throw new Error("cedo demais");
    expect(stepPosition(step)).toEqual({ index: 2, total: 2 + MODE_SLIDES.user.length });
    const last = { kind: "slide" as const, mode: "company" as const, index: MODE_SLIDES.company.length - 1 };
    expect(nextStep(last, "company")).toBe("finish");
    expect(previousStep({ kind: "slide", mode: "user", index: 0 })).toEqual({ kind: "choice" });
    expect(previousStep({ kind: "choice" })).toEqual({ kind: "welcome" });
  });

  it("código novo não abre o app: volta à calculadora (issue #180)", () => {
    expect(gateAfterNewCode("user")).toBe("locked");
    expect(gateAfterNewCode("company")).toBe("open");
  });
});

describe("homeFor: o estabelecimento entra antes de ver qualquer tela", () => {
  it("celular do estabelecimento sem conta abre Entrar, nunca o mapa", () => {
    expect(homeFor("company", false, null)).toBe("signIn");
  });
  it("logado sem perfil depois da busca: tela de erro com saída, nunca carregando para sempre", () => {
    expect(homeFor("company", true, null, true)).toBe("accountError");
  });
  it("depois de entrar espera o perfil e abre o início do ponto", () => {
    expect(homeFor("company", true, null)).toBe("loading");
    expect(homeFor("company", true, "company")).toBe("partner");
  });
  it("usuária que entra no celular do estabelecimento vai para o mapa", () => {
    expect(homeFor("company", true, "user")).toBe("map");
  });
  it("celular da usuária continua no mapa, com ou sem conta", () => {
    expect(homeFor("user", false, null)).toBe("map");
    expect(homeFor("user", true, "user")).toBe("map");
  });
  it("estabelecimento logado nunca fica no tour, na criação do código nem na calculadora", () => {
    expect(modeFromAccount("tour", "company", null)).toBe("company");
    expect(modeFromAccount("setup", "company", "user")).toBe("company");
    expect(modeFromAccount("locked", "company", "user")).toBe("company");
    expect(modeFromAccount("open", "company", "user")).toBe("company");
    expect(modeFromAccount("loading", "company", null)).toBeNull();
    expect(modeFromAccount("tour", "user", null)).toBeNull();
    expect(modeFromAccount("tour", null, null)).toBeNull();
    expect(modeFromAccount("open", "company", "company")).toBeNull();
  });
});

describe("primeiro acesso: pesquisadora", () => {
  it("escolher a equipe abre o celular sem disfarce e mostra as telas da equipe", () => {
    const { deviceModeForTour, MODE_OPTIONS, FINISH_LABEL } = jest.requireActual<typeof import("../domain/tour")>("../domain/tour");
    expect(MODE_OPTIONS.map((o) => o.mode)).toEqual(["user", "company", "team"]);
    expect(deviceModeForTour("team")).toBe("company");
    expect(deviceModeForTour("user")).toBe("user");
    expect(FINISH_LABEL.team).toBe("Entrar ou criar conta");
    const last = { kind: "slide" as const, mode: "team" as const, index: MODE_SLIDES.team.length - 1 };
    expect(stepPosition(last)).toEqual({ index: 1 + MODE_SLIDES.team.length, total: 2 + MODE_SLIDES.team.length });
    expect(nextStep(last, "team")).toBe("finish");
  });
  it("cadastro: pesquisadora em qualquer celular; usuária só onde há disfarce", () => {
    const { signUpProfiles } = jest.requireActual<typeof import("@/features/auth/domain/accountTypes")>("@/features/auth/domain/accountTypes");
    expect(signUpProfiles("user")).toEqual(["user", "team"]);
    expect(signUpProfiles("company")).toEqual(["company", "team"]);
    expect(signUpProfiles(null)).toEqual(["user", "company", "team"]);
  });
});
