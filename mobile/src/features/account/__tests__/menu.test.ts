import { accountMenu, ACCOUNT_TITLE, showBrand, type MenuGroup, type MenuInput } from "../domain/menu";

const base: MenuInput = { signedIn: true, verified: true, role: "user", admin: false, mode: "user", research: "none" };
const menu = (over: Partial<MenuInput> = {}) => accountMenu({ ...base, ...over });
const ids = (groups: MenuGroup[], id?: string) => groups.filter((g) => !id || g.id === id).flatMap((g) => g.items.map((i) => i.id));
const labels = (groups: MenuGroup[]) => groups.flatMap((g) => g.items.map((i) => i.label));

describe("menu do perfil (issue #184)", () => {
  it("todo perfil usa a mesma ordem: conta, app, privacidade e sessão", () => {
    const team = menu({ research: "researcher", team: true });
    const company = menu({ role: "company", mode: "company" });
    expect(menu().map((g) => g.id)).toEqual(["account", "app", "security", "other", "exit"]);
    expect(company.map((g) => g.id)).toEqual(["account", "security", "exit"]);
    expect(team.map((g) => g.id)).toEqual(["account", "app", "security", "exit"]);
    for (const m of [menu(), team, company]) {
      expect(ids(m, "account")).toEqual([m === company ? "estabelecimento" : "dados", "sessoes"]);
      expect(ids(m, "exit")).toEqual(["sair"]);
    }
  });

  it("usuária: alertas, contatos e disfarce; o código da equipe fica fechado em Outros acessos", () => {
    const m = menu();
    expect(ids(m, "app")).toEqual(["alertas", "contatos"]);
    expect(ids(m, "security")).toEqual(["codigoDisfarce", "limparHistorico", "sobre"]);
    expect(ids(m, "other")).toEqual(["ativarPesquisadora"]);
    expect(labels(m).join(" ")).not.toMatch(/pesquisadora|equipe/i);
  });

  it('"Alertas recebidos" virou "Histórico de alertas" (issue #185)', () => {
    expect(menu().find((g) => g.id === "app")!.items[0]).toMatchObject({ label: "Histórico de alertas", href: "/alertas" });
  });

  it("sem itens que não se aplicam: nada de pesquisa de usabilidade nem equipe de ponto", () => {
    const all = ids(menu({ admin: true, research: "researcher" }));
    expect(all.join(" ")).not.toMatch(/pesquisa\b|equipe/);
    expect(labels(menu()).join(" ")).not.toMatch(/Avaliar o app|Equipe/);
  });

  it("código de acesso só para conta pessoal fora da equipe, depois de saber o acesso dela", () => {
    expect(ids(menu({ research: "requested" }), "other")).toEqual(["ativarPesquisadora"]);
    expect(menu().find((g) => g.id === "other")!.items[0]).not.toHaveProperty("href");
    expect(menu({ research: "loading" }).some((g) => g.id === "other")).toBe(false);
  });

  it("equipe do projeto: só vê os alertas que recebe; nada da usuária comum", () => {
    const all = ids(menu({ research: "researcher", team: true, mode: "company" }));
    expect(ids(menu({ research: "researcher", team: true }), "app")).toEqual(["alertas"]);
    for (const id of ["contatos", "codigoDisfarce", "limparHistorico", "painel"]) expect(all).not.toContain(id);
  });

  it("ponto que também é da administração chega ao painel da equipe; os outros não", () => {
    expect(ids(menu({ role: "company", mode: "company", admin: true }), "app")).toEqual(["painel"]);
    expect(ids(menu({ role: "company", mode: "company" }), "app")).toEqual([]);
  });

  it("estabelecimento: dados da conta e do ponto são um item só (solicitações e formação já são abas do início)", () => {
    const m = menu({ role: "company", mode: "company" });
    expect(ids(m)).toEqual(["estabelecimento", "sessoes", "sobre", "sair"]);
    expect(ids(m, "security")).toEqual(["sobre"]);
    expect(m.some((g) => g.id === "other")).toBe(false);
    expect(ids(m)).not.toContain("ativarPesquisadora");
  });

  it("estabelecimento nunca vê disfarce, código de coação nem contatos, mesmo com o aparelho ainda no modo da usuária", () => {
    const m = menu({ role: "company", mode: "user" });
    const all = m.flatMap((g) => g.items.map((i) => i.id));
    for (const id of ["codigoDisfarce", "contatos", "limparHistorico", "formacao", "alertas"]) expect(all).not.toContain(id);
    expect(all).toContain("estabelecimento");
  });

  it("perfil não encontrado: só segurança e conta", () => {
    const m = menu({ verified: false });
    expect(m.map((g) => g.id)).toEqual(["security", "exit"]);
    expect(ids(m, "exit")).toEqual(["sair", "excluir"]);
  });

  it("sem login: entrar e sobre, em qualquer aparelho", () => {
    expect(ids(menu({ signedIn: false, verified: false, role: null }))).toEqual(["entrar", "sobre"]);
    expect(ids(menu({ signedIn: false, verified: false, role: null, mode: "company" }))).toEqual(["entrar", "sobre"]);
  });

  it("a marca só aparece fora do disfarce", () => {
    expect(showBrand("user")).toBe(false);
    expect(showBrand(null)).toBe(false);
    expect(showBrand("company")).toBe(true);
  });

  it("o título não é o nome da pessoa", () => {
    expect(ACCOUNT_TITLE).toBe("Perfil");
  });
});
