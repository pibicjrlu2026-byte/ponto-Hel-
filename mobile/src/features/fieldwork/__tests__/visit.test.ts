import { canEmailInvite, canInvite, canValidate, emptyVisitForm, hasPersonalData, toVisitData, visitFormProblem, type MappedShop, type VisitForm } from "../domain/visit";

const here = { latitude: -9.62, longitude: -35.73, accuracy: 11.6 };
const filled = (over: Partial<VisitForm> = {}): VisitForm => ({
  ...emptyVisitForm(),
  shopType: "mercadinho",
  hours: "comercial",
  staff: "2a5",
  womenOnStaff: "sim",
  adhesion: 4,
  ...over,
});
const ana = { uid: "ana", name: " Ana " };

describe("formulário de visita", () => {
  it("aceita endereço sem GPS e valida as escolhas do perfil", () => {
    expect(visitFormProblem(filled(), null)).toBeNull();
    expect(visitFormProblem(filled({ shopType: null }), here)).toMatch(/tipo/);
    expect(visitFormProblem(filled({ adhesion: null }), here)).toMatch(/adesão/);
    expect(visitFormProblem(filled(), here)).toBeNull();
  });

  it("e-mail do comércio é opcional, conferido e guardado em minúsculas", () => {
    expect(visitFormProblem(filled({ shopEmail: "sem-arroba" }), here)).toMatch(/e-mail do comércio/);
    expect(visitFormProblem(filled({ shopEmail: "  " }), here)).toBeNull();
    expect(toVisitData(filled({ shopEmail: " Contato@Padaria.Test " }), here, ana, 1).shopEmail).toBe("contato@padaria.test");
    expect(toVisitData(filled(), here, ana, 1)).not.toHaveProperty("shopEmail");
  });

  it("convite por e-mail: só quem registrou, com e-mail, antes de o comércio se cadastrar", () => {
    const base = { id: "s", createdBy: "ana", status: "pending", shopEmail: "c@p.test" } as unknown as MappedShop;
    expect(canEmailInvite(base, "ana")).toBe(true);
    expect(canEmailInvite(base, "bia")).toBe(false);
    expect(canEmailInvite({ ...base, shopEmail: undefined }, "ana")).toBe(false);
    expect(canEmailInvite({ ...base, pointUid: "p" }, "ana")).toBe(false);
    expect(canEmailInvite({ ...base, status: "rejected" }, "ana")).toBe(false);
  });

  it("recusa CPF e telefone nas observações", () => {
    expect(hasPersonalData("Dona Maria, CPF 123.456.789-09")).toBe(true);
    expect(hasPersonalData("zap (82) 99999-1234")).toBe(true);
    expect(hasPersonalData("Abre às 7h, fecha 20h, 2 funcionárias")).toBe(false);
    expect(visitFormProblem(filled({ notes: "fone 82999991234" }), here)).toMatch(/CPF nem telefone/);
    expect(visitFormProblem(filled({ address: "Rua A, 10, CEP 57000-000" }), here)).toBeNull();
  });

  it("monta os dados só com campos preenchidos", () => {
    const data = toVisitData(filled({ shopName: "  Boa Vista ", notes: "   " }), here, ana, 1000);
    expect(data).toEqual({
      createdBy: "ana",
      createdByName: "Ana",
      lat: -9.62,
      lng: -35.73,
      accuracy: 12,
      shopName: "Boa Vista",
      shopType: "mercadinho",
      hours: "comercial",
      staff: "2a5",
      womenOnStaff: "sim",
      adhesion: 4,
      visitedAtMs: 1000,
    });
    expect(toVisitData(filled(), { ...here, accuracy: null }, ana, 1)).not.toHaveProperty("accuracy");
    expect(toVisitData(filled({ street: "Rua A", number: "10", postalCode: "57000-000" }), null, ana, 1)).toMatchObject({ address: "Rua A, 10, 57000-000" });
  });
});

describe("validação e convite", () => {
  const shop = (over: Partial<MappedShop> = {}): MappedShop => ({ ...toVisitData(filled(), here, ana, 1), id: "v1", status: "pending", ...over });

  it("a autora não valida o próprio registro", () => {
    expect(canValidate(shop(), "ana")).toBe(false);
    expect(canValidate(shop(), "bia")).toBe(true);
    expect(canValidate(shop({ status: "validated" }), "bia")).toBe(false);
  });

  it("convite só para validado e ainda sem cadastro", () => {
    expect(canInvite(shop())).toBe(false);
    expect(canInvite(shop({ status: "validated" }))).toBe(true);
    expect(canInvite(shop({ status: "validated", pointUid: "loja" }))).toBe(false);
  });
});
