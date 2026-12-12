import { adminLoginEmail, looksLikeLogin, parseAdminLogin } from "@/features/auth/domain/adminLogin";
import { accessLabel, countUsers, diffUser, filterUsers, teamCodeProblem, type AdminUser } from "../domain/users";

const u = (over: Partial<AdminUser>): AdminUser => ({ uid: "x", name: "Ana", role: "user", admin: false, researcher: false, disabled: false, hasRecoveryEmail: false, point: null, createdAt: null, lastLogin: null, ...over });
const shop = u({ uid: "loja", name: "Dona Maria", role: "company", point: { name: "Mercadinho São José", activity: "", address: "Rua A", phone: "", hours: "", status: "liberado" } });
const list = [u({ uid: "a" }), u({ uid: "adm", name: "Coordenação", admin: true }), u({ uid: "p", name: "Bia", researcher: true, disabled: true }), shop];

describe("contas e acessos", () => {
  it("filtra por tipo, equipe, desativadas e busca sem acento pelo nome ou ponto", () => {
    expect(filterUsers(list, "usuarias", "").map((x) => x.uid)).toEqual(["a"]);
    expect(filterUsers(list, "equipe", "").map((x) => x.uid)).toEqual(["adm", "p"]);
    expect(filterUsers(list, "desativadas", "").map((x) => x.uid)).toEqual(["p"]);
    expect(filterUsers(list, "todas", "sao jose").map((x) => x.uid)).toEqual(["loja"]);
    expect(countUsers(list)).toEqual({ todas: 4, usuarias: 1, estabelecimentos: 1, equipe: 2, desativadas: 1 });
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

  it("código da equipe forte o bastante", () => {
    expect(teamCodeProblem("PH-12")).toMatch(/8 a 32/);
    expect(teamCodeProblem("SOMENTELETRAS")).toMatch(/letras e números/);
    expect(teamCodeProblem("ph-2027-abcd")).toBeNull();
  });
});

describe("login da administração (sem CPF)", () => {
  it("letras indicam login; números, CPF", () => {
    expect(looksLikeLogin("admin")).toBe(true);
    expect(looksLikeLogin("123.456.789-09")).toBe(false);
  });
  it("aceita só login simples e monta o e-mail interno", () => {
    expect(parseAdminLogin(" Admin ")).toBe("admin");
    expect(parseAdminLogin("ad")).toBeNull();
    expect(parseAdminLogin("a b c")).toBeNull();
    expect(parseAdminLogin("1admin")).toBeNull();
    expect(adminLoginEmail("admin")).toBe("admin@admin.pontohelo.invalid");
  });
});
