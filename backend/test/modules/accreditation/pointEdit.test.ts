import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { AccreditationRejectedError } from "../../../src/modules/accreditation/accreditationError.js";
import { DecideEdit } from "../../../src/modules/accreditation/decideEdit.js";
import { FirestoreAccreditationRepository } from "../../../src/modules/accreditation/infra/firestoreAccreditationRepository.js";
import { SavePoint } from "../../../src/modules/accreditation/savePoint.js";
import { toApprovedPoint } from "../../../src/modules/points/point.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { fixedClock, NOW } from "../../support/fakes.js";

const week = [{ days: [1, 2, 3, 4, 5], open: "08:00", close: "18:00" }];
const data = { name: "Padaria", activity: "Padaria", address: "Rua A, 10", phone: "(82) 3333-4444", hours: "Seg a Sex 8h às 18h", schedule: week, employeeCountRange: "2a5", lat: -9.5, lng: -35.7 };
const rejectedWith = (reason: string) => (e: unknown) => e instanceof AccreditationRejectedError && e.reason === reason;

let fake: FakeFirestore;
let pushes: string[];
beforeEach(() => {
  fake = new FakeFirestore(() => NOW);
  pushes = [];
  fake.store.set("users/loja", { name: "Padaria", role: "company" });
  fake.store.set("users/ana", { name: "Ana", role: "user" });
});
const repo = () => new FirestoreAccreditationRepository(fake.asFirestore());
const save = (body: unknown, uid = "loja") => new SavePoint(repo(), fixedClock, "maceio-parte-alta").execute(uid, body);
const decide = (body: object, actor = "chefe") =>
  new DecideEdit({ isAdmin: async (uid) => uid === "chefe" }, { get: async (uid) => ({ uid, name: "Carla", role: "user" }) }, repo(), { execute: async (_uid, m) => (pushes.push(m.title), { sent: 1, failed: 0, invalidated: 0 }) }, fixedClock).execute(actor, { pointId: "loja", requestedAt: NOW, ...body });
const stored = () => fake.store.get("points/loja")!;
const live = () => toApprovedPoint("loja", stored())!;
const approvedPoint = () => fake.store.set("points/loja", { ...data, status: "liberado", cnpj: "11222333000181", training: { version: 1 } });

describe("dados salvos pelo próprio ponto", () => {
  it("cadastro novo entra em análise; em análise, corrige na hora", async () => {
    assert.deepEqual(await save(data), { outcome: "created" });
    assert.deepEqual([stored().status, stored().territory], ["pending", "maceio-parte-alta"]);
    assert.deepEqual(await save({ ...data, name: "Padaria Sol", schedule: null, hours: "" }), { outcome: "updated" });
    assert.deepEqual([stored().name, "schedule" in stored(), fake.store.get("users/loja")?.name], ["Padaria Sol", false, "Padaria Sol"]);
  });
  it("bloqueado: grava e volta para a análise de uma vez só", async () => {
    fake.store.set("points/loja", { ...data, status: "bloqueado" });
    assert.deepEqual(await save({ ...data, phone: "(82) 99999-8888" }), { outcome: "resubmitted" });
    assert.deepEqual([stored().status, stored().phone], ["pending", "(82) 99999-8888"]);
  });
  it("recusa dados fora do formato e conta que não é de ponto", async () => {
    for (const bad of [{ name: " " }, { address: "x".repeat(161) }, { lat: 91 }, { lng: "1" }, { schedule: [{ days: [9] }] }, { employeeCountRange: "100" }]) await assert.rejects(save({ ...data, ...bad }), rejectedWith("invalid_point"), JSON.stringify(bad));
    await assert.rejects(save(data, "ana"), rejectedWith("not_company"));
  });
});

describe("edição de ponto já aprovado", () => {
  beforeEach(approvedPoint);

  it("abre a revisão e o mapa segue com os dados antigos até aprovar", async () => {
    const before = live();
    assert.deepEqual(await save({ ...data, name: "Padaria Nova", address: "Rua B, 20", lat: -9.6 }), { outcome: "review" });
    assert.deepEqual(live(), before);
    assert.equal(fake.store.get("users/loja")?.name, "Padaria");
    await decide({ approved: true });
    assert.deepEqual([live().name, live().address, live().lat, live().lng], ["Padaria Nova", "Rua B, 20", -9.6, -35.7]);
    assert.deepEqual([stored().status, "pendingEdit" in stored(), stored().cnpj, fake.store.get("users/loja")?.name], ["liberado", false, "11222333000181", "Padaria Nova"]);
    assert.deepEqual(pushes, ["Edição aprovada"]);
  });
  it("aprovar muda só o que foi pedido: a correção da equipe nesse meio-tempo fica", async () => {
    await save({ ...data, phone: "(82) 99999-8888" });
    fake.store.set("points/loja", { ...stored(), address: "Rua A, 12" });
    await decide({ approved: true });
    assert.deepEqual([live().phone, live().address], ["(82) 99999-8888", "Rua A, 12"]);
  });
  it("recusar exige o motivo, mantém o mapa e registra a decisão", async () => {
    await save({ ...data, name: "Outra" });
    await assert.rejects(decide({ approved: false, reason: " " }), rejectedWith("missing_edit_reason"));
    await decide({ approved: false, reason: "Endereço não existe" });
    assert.deepEqual([live().name, "pendingEdit" in stored()], ["Padaria", false]);
    const log = [...fake.store].find(([k]) => k.startsWith("points/loja/decisions/"))?.[1];
    assert.deepEqual([log?.edit, log?.reason, log?.adminName, log?.fields], ["rejected", "Endereço não existe", "Carla", ["name"]]);
  });
  it("salvar de novo troca o pedido; voltar ao que está no mapa retira", async () => {
    await save({ ...data, name: "Uma" });
    assert.deepEqual(await save({ ...data, name: "Duas" }), { outcome: "review" });
    assert.equal((stored().pendingEdit as { changes: { name: string } }).changes.name, "Duas");
    assert.deepEqual(await save(data), { outcome: "unchanged" });
    assert.equal("pendingEdit" in stored(), false);
  });
  it("só a administração decide, e só sobre o pedido que ela viu", async () => {
    await save({ ...data, name: "Outra" });
    await assert.rejects(decide({ approved: true }, "loja"), rejectedWith("not_admin"));
    await assert.rejects(decide({ approved: true, requestedAt: NOW - 1 }), rejectedWith("edit_changed"));
    assert.equal(live().name, "Padaria");
  });
});
