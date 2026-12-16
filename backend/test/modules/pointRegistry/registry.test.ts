import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HttpError } from "../../../src/shared/http/httpError.js";
import { DecideVisit, hoursTypeOf, ListRegistry, RegisterPoint, ReportRegistry, monthlyTimeline, topNeighborhoods, type PointRecord, type RegistryStore, type VisitRecord } from "../../../src/modules/pointRegistry/registry.js";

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
  async create(...[v, by, at]: Parameters<RegistryStore["create"]>) {
    this.visitList.push({ ...v, createdBy: by.uid, createdByName: by.name, createdAt: at, status: "pending", validatedByName: null, validatedAt: null, pointUid: null });
    return "created" as const;
  }
  async decideVisit(id: string, approved: boolean, by: { name: string }, _at: number, reason: string | null) {
    const v = this.visitList.find((x) => x.id === id);
    if (!v) return "not_found" as const;
    if (v.status !== "pending" && !(v.status === "rejected" && approved)) return "already_decided" as const;
    Object.assign(v, { status: approved ? "validated" : "rejected", validatedByName: by.name, rejectReason: reason });
    return "done" as const;
  }
}
const setup = () => {
  const store = new MemoryStore();
  const register = new RegisterPoint(access, store, { execute: async () => ({ lat: -9.6, lng: -35.7 }) }, clock);
  return { store, register, list: new ListRegistry(access, store), decide: new DecideVisit(access, store, clock), report: new ReportRegistry(access, store, clock) };
};
const status = (n: number) => (e: unknown) => e instanceof HttpError && e.status === n;
const page = { page: 1, limit: 5 };

describe("cadastro único de ponto de acolhimento", () => {
  it("é idempotente: reenviar a mesma chave não duplica; chave de outra pessoa é recusada", async () => {
    const s = setup();
    assert.deepEqual(await s.register.execute("ana", form()), { id: "cadastro-0001", created: true, access: null });
    assert.deepEqual(await s.register.execute("ana", form()), { id: "cadastro-0001", created: false, access: null });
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
  it("guarda os dias e as horas, e tira deles a faixa do relatório", async () => {
    const s = setup();
    const week = [{ days: [1, 2, 3, 4, 5], open: "05:00", close: "22:00" }, { days: [6], open: "07:00", close: "12:00" }];
    await s.register.execute("ana", form({ schedule: week, hoursText: "Seg a Sex 5h às 22h; Sáb 7h às 12h" }));
    const [visit] = s.store.visitList;
    assert.deepEqual([visit?.hours, visit?.schedule, visit?.hoursText], ["estendido", week, "Seg a Sex 5h às 22h; Sáb 7h às 12h"]);
    assert.equal((await s.list.execute("ana", page)).items[0]?.hours, "Seg a Sex 5h às 22h; Sáb 7h às 12h");
    for (const schedule of [[], [{ days: [], open: "08:00", close: "18:00" }], [{ days: [1], open: "8h", close: "18:00" }], [week[0], { days: [1], open: "20:00", close: "21:00" }]])
      await assert.rejects(s.register.execute("ana", form({ id: "cadastro-0009", schedule })), status(422), JSON.stringify(schedule));
    const lunch = [{ days: [1], open: "08:00", close: "12:00" }, { days: [1], open: "14:00", close: "17:30" }];
    await s.register.execute("ana", form({ id: "cadastro-0010", schedule: lunch }));
    assert.deepEqual(s.store.visitList.at(-1)?.schedule, lunch);
    assert.equal(hoursTypeOf([{ days: [0], open: "00:00", close: "24:00" }]), "24h");
    assert.equal(hoursTypeOf([{ days: [0], open: "08:00", close: "18:00" }]), "comercial");
  });
  it("não liga o cadastro a uma conta existente, mesmo que um app antigo peça", async () => {
    const s = setup();
    await s.register.execute("adm", form({ ownerUid: "loja" }));
    assert.equal(s.store.visitList[0]?.pointUid, null);
    assert.ok(!("ownerUid" in s.store.visitList[0]!));
  });
  it("contatos só para a administração e para quem cadastrou; todas veem a lista", async () => {
    const s = setup();
    await s.register.execute("ana", form());
    s.store.pointList.push({ id: "loja", name: "Loja", activity: "Loja", address: "Rua B", phone: "8299999999", hours: "", schedule: null, cnpj: "11222333000181", coordinates: null, status: "liberado", createdAt: NOW });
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
    s.store.pointList.push({ id: "loja", name: "Padaria Sol", activity: "", address: "", phone: null, hours: "", schedule: null, cnpj: null, coordinates: null, status: "liberado", createdAt: NOW });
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
  it("recusa diz o motivo a quem cadastrou e pode ser desfeita", async () => {
    const s = setup();
    await s.register.execute("ana", form());
    await assert.rejects(s.decide.execute("adm", "cadastro-0001", false, "  "), status(422));
    await s.decide.execute("adm", "cadastro-0001", false, " Telefone de outra loja ");
    assert.equal((await s.list.execute("ana", page)).items[0]?.rejectReason, "Telefone de outra loja");
    assert.equal((await s.list.execute("bia", page)).items[0]?.rejectReason, null);
    await s.decide.execute("adm", "cadastro-0001", true);
    const [item] = (await s.list.execute("ana", page)).items;
    assert.deepEqual([item?.status, item?.rejectReason], ["validated", null]);
  });
  it("aprovado sem formação não conta como no mapa, e o relatório usa o horário e a equipe que o ponto informou", async () => {
    const s = setup();
    const base = { activity: "Loja", address: "Rua B", phone: null, hours: "", cnpj: null, coordinates: null, status: "liberado" as const, createdAt: NOW };
    s.store.pointList.push(
      { ...base, id: "a", name: "A", schedule: [{ days: [1], open: "00:00", close: "24:00" }], employeeCountRange: "6mais", coordinates: { lat: -9.6, lng: -35.7 }, onMap: true },
      { ...base, id: "b", name: "B", schedule: null },
      { ...base, id: "c", name: "C (sem localização)", schedule: null, onMap: true },
    );
    const { items } = await s.list.execute("adm", page);
    assert.deepEqual(items.map((i) => [i.id, i.onMap]), [["a", true], ["b", false], ["c", false]]);
    const r = await s.report.execute("adm", {});
    assert.deepEqual([r.hours.map((h) => [h.id, h.count]), r.staff.map((h) => [h.id, h.count])], [[["24h", 1]], [["6mais", 1]]]);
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
    assert.deepEqual(all.origin, [{ id: "equipe", label: "Pela equipe", count: 2 }]);
    assert.deepEqual(all.neighborhoods, [{ id: "centro", label: "Centro", count: 2 }]);
    assert.equal(all.adhesion.reduce((n, a) => n + a.count, 0), 2);
    assert.equal(all.timeline.length, 12);
    assert.equal(all.timeline.at(-1)?.count, 2);
  });
  it("a linha do tempo mostra 12 meses, com zero nos vazios, e ignora o que é mais antigo", () => {
    const line = monthlyTimeline(["2027-01-10T12:00:00Z", "2026-12-31T23:30:00Z", "2020-01-01T12:00:00Z", null], Date.parse("2027-01-15T12:00:00Z"), "America/Maceio");
    assert.deepEqual([line[0]?.id, line.at(-1)?.id], ["2026-02", "2027-01"]);
    assert.deepEqual(line.slice(-2).map((m) => [m.label, m.count]), [["dez/26", 1], ["jan/27", 1]]);
  });
  it("junta grafias do mesmo bairro e soma os menores em Outros bairros", () => {
    assert.deepEqual(topNeighborhoods(["Centro", "centro ", null, "Poço"]), [{ id: "centro", label: "Centro", count: 2 }, { id: "poco", label: "Poço", count: 1 }]);
    const many = topNeighborhoods([..."abcdefghij"].flatMap((b, i) => Array<string>(12 - i).fill(`Bairro ${b}`)));
    assert.equal(many.length, 8);
    assert.deepEqual(many.at(-1), { id: "outros-bairros", label: "Outros bairros", count: 12 - 7 + (12 - 8) + (12 - 9) });
  });
});

describe("edição de ponto aprovado na lista", () => {
  it("entra em Pendentes sem sair de Aprovados, e só a administração vê o pedido", async () => {
    const s = setup();
    s.store.pointList = [{ id: "loja", name: "Padaria", activity: "", address: "", phone: null, hours: "", schedule: null, cnpj: null, coordinates: null, status: "liberado", onMap: true, edit: { changes: { name: "Nova" }, requestedAt: NOW }, createdAt: NOW }];
    const pending = await s.list.execute("adm", { ...page, filter: "pendentes" });
    assert.deepEqual([pending.items[0]?.edit?.changes.name, pending.items[0]?.name, pending.counts.ativos], ["Nova", "Padaria", 1]);
    const team = await s.list.execute("ana", { ...page, filter: "ativos" });
    assert.deepEqual([team.items[0]?.edit, team.counts.pendentes], [null, 0]);
  });
});
