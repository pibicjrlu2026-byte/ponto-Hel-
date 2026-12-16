import { canValidate, emptyVisitForm, hasPersonalData, toVisitData, visitFormProblem, type MappedShop, type VisitForm } from "../domain/visit";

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

  it("e-mail do ponto é opcional, conferido e guardado em minúsculas", () => {
    expect(visitFormProblem(filled({ shopEmail: "sem-arroba" }), here)).toMatch(/e-mail do ponto/);
    expect(visitFormProblem(filled({ shopEmail: "  " }), here)).toBeNull();
    expect(toVisitData(filled({ shopEmail: " Contato@Padaria.Test " }), here, ana, 1).shopEmail).toBe("contato@padaria.test");
    expect(toVisitData(filled(), here, ana, 1)).not.toHaveProperty("shopEmail");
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

describe("validação", () => {
  const shop = (over: Partial<MappedShop> = {}): MappedShop => ({ ...toVisitData(filled(), here, ana, 1), id: "v1", status: "pending", ...over });

  it("a autora não valida o próprio registro", () => {
    expect(canValidate(shop(), "ana")).toBe(false);
    expect(canValidate(shop(), "bia")).toBe(true);
    expect(canValidate(shop({ status: "validated" }), "bia")).toBe(false);
  });
});
