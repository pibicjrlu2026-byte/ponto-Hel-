import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HttpError } from "../../../src/shared/http/httpError.js";
import { DecideVisit, ListRegistry, RegisterPoint, ReportRegistry, type PointRecord, type RegistryStore, type VisitRecord } from "../../../src/modules/pointRegistry/registry.js";

const NOW = 1_800_000_000_000;
const clock = { now: () => NOW };
const access = { isAdmin: async (u: string) => u === "adm", isStaff: async (u: string) => ["adm", "ana", "bia"].includes(u) };
const form = (over: Record<string, unknown> = {}) => ({ id: "cadastro-0001", name: "Padaria Sol", shopType: "padaria", hours: "comercial", staff: "2a5", womenOnStaff: "sim", adhesion: 4, phone: "8233334444", email: "Contato@sol.test", cnpj: "11.222.333/0001-81", address: { street: "Rua A", number: "10", district: "Centro", city: "Maceió", state: "al" }, ...over });

class MemoryStore implements RegistryStore {
  visitList: VisitRecord[] = [];
  pointList: PointRecord[] = [];
  async personName(uid: string) { return `Pessoa ${uid}`; }
  async points() { return this.pointList; }
  async visits() { return this.visitList; }
  async existing(id: string) { const v = this.visitList.find((x) => x.id === id); return v ? { createdBy: v.createdBy } : null; }
  async create(...[v, by, at, , pointUid]: Parameters<RegistryStore["create"]>) {
    this.visitList.push({ ...v, createdBy: by.uid, createdByName: by.name, createdAt: at, status: "pending", validatedByName: null, validatedAt: null, pointUid, inviteCode: null });
    return "created" as const;
  }
  async decideVisit(id: string, approved: boolean, by: { name: string }) {
    const v = this.visitList.find((x) => x.id === id);
    if (!v) return "not_found" as const;
    if (v.status !== "pending") return "already_decided" as const;
    Object.assign(v, { status: approved ? "validated" : "rejected", validatedByName: by.name });
    return "done" as const;
  }
}
const setup = () => {
  const store = new MemoryStore();
  const owners: unknown[] = [];
  const register = new RegisterPoint(access, store, { execute: async () => ({ lat: -9.6, lng: -35.7 }) }, { execute: async (raw) => void owners.push(raw) }, clock);
  return { store, owners, register, list: new ListRegistry(access, store), decide: new DecideVisit(access, store, clock), report: new ReportRegistry(access, store) };
};
const status = (n: number) => (e: unknown) => e instanceof HttpError && e.status === n;
const page = { page: 1, limit: 5 };

describe("cadastro único de ponto de acolhimento", () => {
  it("é idempotente: reenviar a mesma chave não duplica; chave de outra pessoa é recusada", async () => {
    const s = setup();
    assert.deepEqual(await s.register.execute("ana", form()), { id: "cadastro-0001", created: true });
    assert.deepEqual(await s.register.execute("ana", form()), { id: "cadastro-0001", created: false });
    assert.equal(s.store.visitList.length, 1);
    await assert.rejects(s.register.execute("bia", form()), status(409));
  });
  it("recusa quem não é da equipe e dados inválidos", async () => {
    const s = setup();
    await assert.rejects(s.register.execute("usuaria", form()), status(403));
    for (const bad of [{ name: " " }, { shopType: "banco" }, { adhesion: 6 }, { cnpj: "11222333000100" }, { email: "x" }, { notes: "cpf 529.982.247-25" }, { address: {} }, { id: "x" }])
      await assert.rejects(s.register.execute("ana", form(bad)), status(422), JSON.stringify(bad));
    assert.equal(s.store.visitList.length, 0);
  });
  it("só a administração vincula uma conta existente", async () => {
    const s = setup();
    await assert.rejects(s.register.execute("ana", form({ ownerUid: "loja" })), status(403));
    await s.register.execute("adm", form({ ownerUid: "loja" }));
    assert.equal(s.owners.length, 1);
  });
  it("contatos só para a administração e para quem cadastrou; todas veem a lista", async () => {
    const s = setup();
    await s.register.execute("ana", form());
    s.store.pointList.push({ id: "loja", name: "Loja", activity: "Loja", address: "Rua B", phone: "8299999999", hours: "", cnpj: "11222333000181", coordinates: null, status: "liberado", createdAt: NOW });
    const bia = await s.list.execute("bia", page);
    assert.equal(bia.total, 2);
    assert.ok(bia.items.every((i) => i.contact === null));
    assert.ok(!JSON.stringify(bia).includes("11222333000181"));
    assert.equal((await s.list.execute("bia", { ...page, search: "11222333" })).total, 0);
    const ana = await s.list.execute("ana", { ...page, scope: "mine" });
    assert.deepEqual(ana.items.map((i) => i.contact?.email), ["contato@sol.test"]);
    assert.ok((await s.list.execute("adm", page)).items.every((i) => i.contact));
    await assert.rejects(s.list.execute("usuaria", page), status(403));
  });
  it("cadastro que virou ponto aparece uma vez, com quem registrou", async () => {
    const s = setup();
    await s.register.execute("ana", form());
    s.store.visitList[0]!.pointUid = "loja";
    s.store.pointList.push({ id: "loja", name: "Padaria Sol", activity: "", address: "", phone: null, hours: "", cnpj: null, coordinates: null, status: "liberado", createdAt: NOW });
    const { items } = await s.list.execute("adm", page);
    assert.equal(items.length, 1);
    assert.equal(items[0]!.registeredBy, "Pessoa ana");
    assert.equal((await s.list.one("ana", "loja")).mine, true);
  });
  it("busca e filtro valem para a base toda, com páginas de 5", async () => {
    const s = setup();
    for (let i = 0; i < 12; i++) await s.register.execute("ana", form({ id: `cadastro-${1000 + i}`, name: i === 11 ? "Salão São João" : `Loja ${i}` }));
    const last = await s.list.execute("adm", { page: 9, limit: 5 });
    assert.deepEqual([last.page, last.pages, last.items.length], [3, 3, 2]);
    assert.equal((await s.list.execute("adm", { ...page, search: "sao joao" })).total, 1);
    assert.equal(last.counts.pendentes, 12);
  });
  it("pesquisadora não valida; admin valida uma vez só", async () => {
    const s = setup();
    await s.register.execute("ana", form());
    await assert.rejects(s.decide.execute("bia", "cadastro-0001", true), status(403));
    await s.decide.execute("adm", "cadastro-0001", true);
    await assert.rejects(s.decide.execute("adm", "cadastro-0001", false), status(409));
    assert.equal((await s.list.execute("adm", { ...page, filter: "aguardando" })).total, 1);
  });
  it("relatório agrega por tipo, horário e mulheres, respeitando os filtros", async () => {
    const s = setup();
    await s.register.execute("ana", form());
    await s.register.execute("ana", form({ id: "cadastro-0002", shopType: "salao", womenOnStaff: "nao", hours: "24h" }));
    const all = await s.report.execute("adm", {});
    assert.equal(all.total, 2);
    assert.deepEqual(all.hours.map((h) => h.id).sort(), ["24h", "comercial"]);
    assert.deepEqual((await s.report.execute("adm", { women: "sim" })).types.map((t) => t.id), ["padaria"]);
    await assert.rejects(s.report.execute("ana", {}), status(403));
  });
});
