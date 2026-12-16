import { gateAfterModeChange, gateAfterNewCode, gateOnBackground, homeFor, initialGate, isDisguised, locksOn, modeFromAccount, resolveMode } from "../domain/appMode";

describe("primeiro acesso e modo do aparelho", () => {
  it("sem conta abre na tela inicial, sem pedir código; instalação antiga com código vira usuária (nunca abre sem o código)", () => {
    expect(resolveMode(null, false)).toBeNull();
    expect(resolveMode(null, true)).toBe("user");
    expect(resolveMode("company", true)).toBe("company");
    expect(initialGate(null, false)).toBe("open");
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

  it("o código do disfarce só é pedido depois da conta, e só para a usuária", () => {
    expect(gateAfterModeChange(initialGate(null, false), "user", false)).toBe("setup");
    expect(gateAfterModeChange(initialGate(null, false), "company", false)).toBe("open");
  });

  it("login de usuária num celular de estabelecimento liga o disfarce na hora", () => {
    expect(gateAfterModeChange("open", "user", false)).toBe("setup");
    expect(gateAfterModeChange("open", "user", true)).toBe("open");
    expect(gateAfterModeChange("setup", "user", true)).toBe("locked");
    expect(gateAfterModeChange("setup", "company", false)).toBe("open");
  });

  it("código novo não abre o app: volta à calculadora (issue #180)", () => {
    expect(gateAfterNewCode("user")).toBe("locked");
    expect(gateAfterNewCode("company")).toBe("open");
  });
});

describe("homeFor: o estabelecimento entra antes de ver qualquer tela", () => {
  it("sem conta abre a tela inicial, no aparelho novo e no do estabelecimento", () => {
    expect(homeFor(null, false, null)).toBe("start");
    expect(homeFor("company", false, null)).toBe("start");
    expect(homeFor(null, true, null)).toBe("loading");
  });
  it("logado sem perfil depois da busca: tela de erro com saída, nunca carregando para sempre", () => {
    expect(homeFor("company", true, null, true)).toBe("accountError");
    expect(homeFor("user", true, null, true)).toBe("accountError");
    expect(homeFor("user", true, null, false)).toBe("map");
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
  it("estabelecimento logado nunca fica na criação do código nem na calculadora", () => {
    expect(modeFromAccount("open", "company", null)).toBe("company");
    expect(modeFromAccount("setup", "company", "user")).toBe("company");
    expect(modeFromAccount("locked", "company", "user")).toBe("company");
    expect(modeFromAccount("open", "company", "user")).toBe("company");
    expect(modeFromAccount("loading", "company", null)).toBeNull();
    expect(modeFromAccount("open", "user", null)).toBeNull();
    expect(modeFromAccount("open", null, null)).toBeNull();
    expect(modeFromAccount("open", "company", "company")).toBeNull();
  });
});
