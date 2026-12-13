import { accountMenu, ACCOUNT_TITLE, showBrand, type MenuGroup, type MenuInput } from "../domain/menu";

const base: MenuInput = { signedIn: true, verified: true, role: "user", admin: false, mode: "user", research: "none" };
const menu = (over: Partial<MenuInput> = {}) => accountMenu({ ...base, ...over });
const ids = (groups: MenuGroup[], id?: string) => groups.filter((g) => !id || g.id === id).flatMap((g) => g.items.map((i) => i.id));
const labels = (groups: MenuGroup[]) => groups.flatMap((g) => g.items.map((i) => i.label));

describe("menu de Minha conta (issue #184)", () => {
  it("usuária: três grupos claros e o pedido de pesquisadora escondido em Outros acessos", () => {
    const m = menu();
    expect(m.map((g) => g.title)).toEqual(["Seu app", "Segurança e privacidade", "Conta", "Outros acessos"]);
    expect(ids(m, "app")).toEqual(["alertas", "contatos"]);
    expect(ids(m, "security")).toEqual(["codigoDisfarce", "limparHistorico", "sobre"]);
    expect(ids(m, "account")).toEqual(["emailRecuperacao", "sair", "excluir"]);
    expect(ids(m, "other")).toEqual(["ativarPesquisadora"]);
    expect(labels(m.filter((g) => g.id !== "other")).join(" ")).not.toMatch(/pesquisadora|equipe/i);
  });

  it('"Alertas recebidos" virou "Histórico de alertas" (issue #185)', () => {
    expect(menu().find((g) => g.id === "app")!.items[0]).toMatchObject({ label: "Histórico de alertas", href: "/alertas" });
  });

  it("sem itens que não se aplicam: nada de pesquisa de usabilidade nem equipe de ponto", () => {
    const all = ids(menu({ admin: true, research: "researcher" }));
    expect(all.join(" ")).not.toMatch(/pesquisa\b|equipe/);
    expect(labels(menu()).join(" ")).not.toMatch(/Avaliar o app|Equipe/);
  });

  it("quem pediu o papel de pesquisadora vê o item direto", () => {
    expect(ids(menu({ research: "requested" }), "other")).toEqual(["ativarPesquisadora"]);
    expect(labels(menu({ research: "none" })).join(" ")).toMatch(/Acessar como pesquisadora/);
    const activate = menu({ research: "none" }).find((g) => g.id === "other")!.items[0]!;
    expect(activate.id).toBe("ativarPesquisadora");
    expect(activate).not.toHaveProperty("href");
    expect(ids(menu({ research: "requested" }), "app")).not.toContain("painel");
    expect(menu({ research: "loading" }).some((g) => g.id === "other")).toBe(false);
  });

  it("equipe do projeto: só os atalhos da equipe, nada da usuária comum", () => {
    const researcher = menu({ research: "researcher", team: true, mode: "company" });
    expect(researcher.map((g) => g.title)).toEqual(["Equipe do projeto", "Privacidade", "Conta"]);
    expect(ids(researcher, "team")).toEqual(["coleta"]);
    expect(ids(menu({ admin: true, research: "researcher", team: true }), "team")).toEqual(["coleta", "admin", "usuarios", "indicadores"]);
    const all = ids(researcher);
    for (const id of ["alertas", "contatos", "codigoDisfarce", "limparHistorico", "painel"]) expect(all).not.toContain(id);
  });

  it("estabelecimento: só os dados do ponto (solicitações e formação já são abas do início)", () => {
    const m = menu({ role: "company", mode: "company" });
    expect(ids(m, "app")).toEqual(["estabelecimento"]);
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
    expect(m.map((g) => g.id)).toEqual(["security", "account"]);
    expect(ids(m, "account")).toEqual(["sair", "excluir"]);
  });

  it("sem login: entrar e sobre; trocar quem usa só no celular do estabelecimento", () => {
    expect(ids(menu({ signedIn: false, verified: false, role: null }))).toEqual(["entrar", "sobre"]);
    expect(ids(menu({ signedIn: false, verified: false, role: null, mode: "company" }))).toEqual(["entrar", "trocarModo", "sobre"]);
  });

  it("a marca só aparece fora do disfarce", () => {
    expect(showBrand("user")).toBe(false);
    expect(showBrand(null)).toBe(false);
    expect(showBrand("company")).toBe(true);
  });

  it("o título não é o nome da pessoa", () => {
    expect(ACCOUNT_TITLE).toBe("Minha conta");
  });
});
