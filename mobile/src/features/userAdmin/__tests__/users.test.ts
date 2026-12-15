import { accessLabel, countUsers, diffUser, filterUsers, type AdminUser } from "../domain/users";

const u = (over: Partial<AdminUser>): AdminUser => ({ uid: "x", name: "Ana", role: "user", admin: false, researcher: false, disabled: false, hasRecoveryEmail: false, point: null, createdAt: null, lastLogin: null, ...over });
const shop = u({ uid: "loja", name: "Dona Maria", role: "company", point: { name: "Mercadinho São José", activity: "", address: "Rua A", phone: "", hours: "", status: "liberado" } });
const list = [u({ uid: "a" }), u({ uid: "adm", name: "Coordenação", admin: true }), u({ uid: "p", name: "Bia", researcher: true, disabled: true }), shop];

describe("contas e acessos", () => {
  it("filtra somente contas pessoais por situação/equipe e busca sem acento", () => {
    expect(filterUsers(list, "ativas", "").map((x) => x.uid)).toEqual(["a", "adm"]);
    expect(filterUsers(list, "equipe", "").map((x) => x.uid)).toEqual(["adm", "p"]);
    expect(filterUsers(list, "desativadas", "").map((x) => x.uid)).toEqual(["p"]);
    expect(filterUsers(list, "todas", "sao jose")).toEqual([]);
    expect(countUsers(list)).toEqual({ todas: 3, ativas: 2, desativadas: 1, equipe: 2 });
  });

  it("nível de acesso em palavras", () => {
    expect(accessLabel(list[0]!)).toBe("Usuária");
    expect(accessLabel(list[1]!)).toBe("Administração");
    expect(accessLabel(u({ admin: true, researcher: true }))).toBe("Administração · Pesquisadora");
    expect(accessLabel(shop)).toBe("Estabelecimento");
  });

  it("envia só o que mudou", () => {
    const same = { name: "Dona Maria", role: "company" as const, admin: false, researcher: false, point: { name: "Mercadinho São José", activity: "", address: "Rua A", phone: "", hours: "" }, recoveryEmail: "" };
    expect(diffUser(shop, same)).toEqual({});
    expect(diffUser(shop, { ...same, name: " Maria ", researcher: true, point: { ...same.point, address: "Rua B " }, recoveryEmail: "m@x.com" })).toEqual({ name: "Maria", researcher: true, point: { address: "Rua B" }, recoveryEmail: "m@x.com" });
  });
});
