import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { AccreditationRejectedError } from "../../../src/modules/accreditation/accreditationError.js";
import { ACCREDITATION_CRITERIA } from "../../../src/modules/accreditation/criteria.js";
import { DecidePoint } from "../../../src/modules/accreditation/decidePoint.js";
import { ResubmitPoint } from "../../../src/modules/accreditation/resubmitPoint.js";
import { parseDecision } from "../../../src/modules/accreditation/decision.js";
import { decideResultJson } from "../../../src/modules/accreditation/decisionJson.js";
import { FirestoreAccreditationRepository } from "../../../src/modules/accreditation/infra/firestoreAccreditationRepository.js";
import type { PushMessage } from "../../../src/modules/devices/ports.js";
import { FirestorePartnerTrainingRepository } from "../../../src/modules/training/infra/firestorePartnerTrainingRepository.js";
import { FirestoreProtocolRepository } from "../../../src/modules/training/infra/firestoreProtocolRepository.js";
import { TrainingSeal } from "../../../src/modules/training/trainingSeal.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { fixedClock, NOW } from "../../support/fakes.js";

const ALL = ACCREDITATION_CRITERIA.map((c) => c.id);

let fake: FakeFirestore;
let pushes: { uid: string; message: PushMessage }[];
let pushFails: boolean;
beforeEach(() => {
  fake = new FakeFirestore(() => NOW);
  pushes = [];
  pushFails = false;
  fake.store.set("points/padaria", { name: "Padaria", status: "pending" });
});

const decide = () =>
  new DecidePoint(
    { isAdmin: async (uid) => uid === "chefe" },
    { get: async (uid) => (uid === "chefe" ? { uid, name: "Carla", role: "user" } : null), contactsOf: async () => [] },
    new FirestoreAccreditationRepository(fake.asFirestore()),
    new TrainingSeal(new FirestoreProtocolRepository(fake.asFirestore()), new FirestorePartnerTrainingRepository(fake.asFirestore())),
    {
      execute: async (uid, message) => {
        if (pushFails) throw new Error("fcm fora");
        pushes.push({ uid, message });
        return { sent: 1, failed: 0, invalidated: 0 };
      },
    },
    fixedClock,
  );

const decisions = () => [...fake.store].filter(([k]) => k.startsWith("points/padaria/decisions/")).map(([, v]) => v);
const rejectedWith = (reason: string) => (e: unknown) => e instanceof AccreditationRejectedError && e.reason === reason;

describe("credenciamento (issue #112)", () => {
  it("aprova com todos os critérios, registra quem decidiu e avisa o estabelecimento", async () => {
    const r = await decide().execute("chefe", { pointId: "padaria", status: "liberado", criteria: ALL, reason: null });
    assert.equal(fake.store.get("points/padaria")?.status, "liberado");
    const [log] = decisions();
    assert.deepEqual([log?.status, log?.previousStatus, log?.adminUid, log?.adminName, log?.criteria], ["liberado", "pending", "chefe", "Carla", ALL]);
    assert.equal((log?.at as Timestamp).toMillis(), NOW);
    assert.deepEqual([pushes[0]?.uid, pushes[0]?.message.title], ["padaria", "Cadastro aprovado"]);
    assert.equal(decideResultJson(r).at, new Date(NOW).toISOString());
  });
  it("bloqueia com motivo e guarda os critérios marcados; o push não leva o motivo", async () => {
    await decide().execute("chefe", { pointId: "padaria", status: "bloqueado", criteria: ["horario"], reason: "Sem local reservado." });
    assert.equal(fake.store.get("points/padaria")?.status, "bloqueado");
    assert.deepEqual([decisions()[0]?.reason, decisions()[0]?.criteria], ["Sem local reservado.", ["horario"]]);
    assert.doesNotMatch(pushes[0]!.message.body, /local reservado/);
  });
  it("recusa quem não é admin, ponto inexistente, aprovação incompleta e bloqueio sem motivo", async () => {
    await assert.rejects(decide().execute("padaria", { pointId: "padaria", status: "liberado", criteria: ALL, reason: null }), rejectedWith("not_admin"));
    await assert.rejects(decide().execute("chefe", { pointId: "nada", status: "liberado", criteria: ALL, reason: null }), rejectedWith("point_not_found"));
    await assert.rejects(decide().execute("chefe", { pointId: "padaria", status: "liberado", criteria: ["visita"], reason: null }), rejectedWith("missing_criteria"));
    await assert.rejects(decide().execute("chefe", { pointId: "padaria", status: "bloqueado", criteria: [], reason: null }), rejectedWith("missing_reason"));
    assert.equal(fake.store.get("points/padaria")?.status, "pending");
    assert.equal(decisions().length, 0);
  });
  it("formação feita antes do cadastro vira o selo do ponto na decisão", async () => {
    const feita = { version: 1, completedAt: Timestamp.fromMillis(NOW - 1000), score: 90 };
    fake.store.set("training/current", { version: 1, publishedAt: Timestamp.fromMillis(NOW - 5000), modules: [] });
    fake.store.set("points/padaria/trainees/padaria", feita);
    await decide().execute("chefe", { pointId: "padaria", status: "liberado", criteria: ALL, reason: null });
    assert.deepEqual(fake.store.get("points/padaria")?.training, { ...feita, dueAt: null });
  });
  it("falha no push não desfaz a decisão", async () => {
    pushFails = true;
    const r = await decide().execute("chefe", { pointId: "padaria", status: "liberado", criteria: ALL, reason: null });
    assert.equal(r.notified, 0);
    assert.equal(decisions().length, 1);
  });
  it("valida o corpo: status, critérios conhecidos, motivo curto", () => {
    assert.deepEqual(parseDecision({ pointId: "p1", status: "bloqueado", criteria: ["visita", "horario", "visita"], reason: "  motivo  " }), {
      pointId: "p1", status: "bloqueado", criteria: ["horario", "visita"], reason: "motivo",
    });
    assert.equal(parseDecision({ pointId: "p1", status: "pending", criteria: [] }), null);
    assert.equal(parseDecision({ pointId: "p1", status: "liberado", criteria: ["inventado"] }), null);
    assert.equal(parseDecision({ pointId: "../x", status: "liberado", criteria: [] }), null);
    assert.equal(parseDecision({ pointId: "p1", status: "bloqueado", criteria: [], reason: "x".repeat(501) }), null);
    assert.equal(parseDecision({ pointId: "p1", status: "liberado", criteria: [], reason: "   " })?.reason, null);
  });

  it("ponto bloqueado volta para a análise ao corrigir os dados, e nunca se libera sozinho", async () => {
    const resubmit = new ResubmitPoint(new FirestoreAccreditationRepository(fake.asFirestore()), fixedClock);
    assert.deepEqual(await resubmit.execute("padaria"), { resubmitted: false });
    await decide().execute("chefe", { pointId: "padaria", status: "bloqueado", criteria: [], reason: "Telefone errado" });
    assert.deepEqual(await resubmit.execute("padaria"), { resubmitted: true });
    assert.equal(fake.store.get("points/padaria")?.status, "pending");
    await assert.rejects(resubmit.execute("nao-existe"), rejectedWith("point_not_found"));
  });
});
