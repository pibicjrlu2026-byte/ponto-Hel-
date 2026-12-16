import { DEFAULT_TEXTS, phaseBadge, protocolTexts } from "../domain/badges";
import { BADGE_CHOICES, fillBadges, MAX_MOTTO, suggestBadge, TEXT_FIELDS, textsProblem } from "../domain/suggestions";

const mod = (title: string, badge?: { icon: "ear"; motto: string }) => ({ title, summary: "", content: [] as string[], ...(badge ? { badge } : {}) });

describe("emblemas e textos recomendados", () => {
  it("recomenda pelo assunto do módulo, com ou sem acento", () => {
    const icon = (t: string) => suggestBadge(mod(t)).icon;
    expect(["Acolher sem julgar", "Segurança imediata", "Rede de apoio", "Sigilo e privacidade", "O que não fazer"].map(icon)).toEqual(["hands", "eye", "shield", "message", "ban"]);
    expect(icon("Escuta ativa")).toBe("ear");
    expect(icon("LEIS E DIREITOS")).toBe("scale");
  });
  it("não repete emblema entre módulos e respeita o que já foi escolhido", () => {
    const chosen = mod("Acolher", { icon: "ear", motto: "Minha frase" });
    const out = fillBadges([chosen, mod("Acolher de novo"), mod("Acolher outra vez"), mod("Assunto sem palavra conhecida")]);
    expect(out[0]).toBe(chosen);
    const icons = out.map((m) => m.badge!.icon);
    expect(new Set(icons).size).toBe(4);
    expect(fillBadges(Array.from({ length: 20 }, () => mod("x"))).every((m) => m.badge)).toBe(true);
  });
  it("tudo que é recomendado cabe nos limites", () => {
    for (const c of BADGE_CHOICES) expect(c.motto.length).toBeLessThanOrEqual(MAX_MOTTO);
    for (const f of TEXT_FIELDS) expect(DEFAULT_TEXTS[f.key].length).toBeLessThanOrEqual(f.max);
    expect(textsProblem(DEFAULT_TEXTS)).toBeNull();
    expect(textsProblem({ ...DEFAULT_TEXTS, right: " " })).toMatch(/Resposta certa/);
  });
  it("o app mostra a escolha da administração; desenho desconhecido cai no do guia", () => {
    expect(phaseBadge({ id: "acolher", badge: { icon: "phone", motto: "Ligue." } })).toMatchObject({ icon: "phone", motto: "Ligue." });
    expect(phaseBadge({ id: "acolher", badge: { icon: "futuro" as never, motto: "Ligue." } }).icon).toBe("hands");
    expect(protocolTexts({}).sealTitle).toBe("Ponto de Acolhimento Certificado");
    expect(protocolTexts({ texts: { ...DEFAULT_TEXTS, right: "Isso!" } }).right).toBe("Isso!");
  });
});
