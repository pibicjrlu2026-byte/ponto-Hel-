import { accountMenu, ACCOUNT_TITLE } from "../domain/menu";

const ids = (links: { testID: string }[]) => links.map((l) => l.testID);

describe("menu de Minha conta", () => {
  it("usuária comum: só o que ela usa; equipe e pesquisa ficam em Outros acessos", () => {
    const m = accountMenu({ role: "user", admin: false, staffMember: false, research: "none" });
    expect(ids(m.main)).toEqual(["menu-alertas", "menu-contatos"]);
    expect(ids(m.other)).toEqual(["menu-equipe", "menu-coleta"]);
    expect(m.main.map((l) => l.label).join(" ")).not.toMatch(/equipe|pesquisadora/i);
  });

  it("quem escolheu esses papéis vê o item direto", () => {
    const staff = accountMenu({ role: "user", admin: false, staffMember: true, research: "requested" });
    expect(ids(staff.main)).toEqual(["menu-alertas", "menu-contatos", "menu-equipe", "menu-coleta"]);
    expect(staff.other).toEqual([]);
    const researcher = accountMenu({ role: "user", admin: false, staffMember: false, research: "researcher" });
    expect(researcher.main.map((l) => l.label)).toContain("Coleta em campo");
    expect(ids(researcher.other)).toEqual(["menu-equipe"]);
  });

  it("enquanto o papel de pesquisadora carrega, não mostra o pedido", () => {
    expect(ids(accountMenu({ role: "user", admin: false, staffMember: false, research: "loading" }).other)).toEqual(["menu-equipe"]);
  });

  it("estabelecimento: dados do ponto, sem itens da usuária", () => {
    const m = accountMenu({ role: "company", admin: true, staffMember: false, research: "none" });
    expect(ids(m.main)).toEqual(["menu-alertas", "menu-estabelecimento", "menu-admin", "menu-indicadores"]);
    expect(m.other).toEqual([]);
  });

  it("convite do questionário de usabilidade (issue #117) só quando liberado", () => {
    expect(ids(accountMenu({ role: "user", admin: false, staffMember: false, research: "none", survey: true }).main)).toContain("menu-pesquisa");
    expect(ids(accountMenu({ role: "user", admin: false, staffMember: false, research: "none" }).main)).not.toContain("menu-pesquisa");
  });

  it("o título não é o nome da pessoa", () => {
    expect(ACCOUNT_TITLE).toBe("Minha conta");
  });
});
