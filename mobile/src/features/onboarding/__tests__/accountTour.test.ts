import { accountNeedsTour, accountSlides, MODE_SLIDES, tourProfileOf, tourVersion } from "../domain/tour";

describe("tour por conta", () => {
  it("cada perfil tem a sua versão, tirada do conteúdo", () => {
    expect(tourVersion("user")).not.toBe(tourVersion("company"));
    expect(tourVersion("company")).toBe(tourVersion("company"));
    expect(tourVersion("company").length).toBeLessThanOrEqual(20);
  });

  it("equipe vê o tour da equipe, que avisa quem aprova os pontos", () => {
    expect(tourProfileOf("user", false, false)).toBe("user");
    expect(tourProfileOf("user", true, false)).toBe("researcher");
    expect(tourProfileOf("user", true, true)).toBe("admin");
    expect(tourProfileOf("company", true, true)).toBe("company");
    expect(new Set((["user", "company", "researcher", "admin"] as const).map(tourVersion)).size).toBe(4);
    for (const mode of ["company", "researcher", "admin"] as const) expect(JSON.stringify(MODE_SLIDES[mode])).toMatch(/aprov/);
  });

  it("passo novo no tour = versão nova (contas antigas veem de novo)", () => {
    const before = tourVersion("company");
    MODE_SLIDES.company.push({ icon: "award", title: "Passo novo", text: "Texto novo." });
    try {
      expect(tourVersion("company")).not.toBe(before);
      expect(accountNeedsTour("company", before, null)).toBe("show");
    } finally {
      MODE_SLIDES.company.pop();
    }
  });

  it("conta que nunca viu, viu versão antiga ou acabou de ver no aparelho", () => {
    const v = tourVersion("user");
    expect(accountNeedsTour("user", undefined, null)).toBe("wait");
    expect(accountNeedsTour("user", null, null)).toBe("show");
    expect(accountNeedsTour("user", "uantiga", null)).toBe("show");
    expect(accountNeedsTour("user", v, null)).toBe("none");
    expect(accountNeedsTour("user", null, v)).toBe("credit");
    expect(accountNeedsTour("user", null, tourVersion("company"))).toBe("show");
  });

  it("o tour da conta não pergunta o perfil de novo", () => {
    expect(accountSlides("company")).toHaveLength(1 + MODE_SLIDES.company.length);
  });
});
