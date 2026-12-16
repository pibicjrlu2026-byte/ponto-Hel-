import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { ClearHistory } from "../../../src/modules/account/clearHistory.js";
import { FirestorePersonalDataStore } from "../../../src/modules/account/infra/firestorePersonalDataStore.js";
import { CancelAlerts } from "../../../src/modules/alerts/cancelAlerts.js";
import { JustifyCancellation, JUSTIFY_WITHIN_MS, SuspiciousCancellations } from "../../../src/modules/alerts/cancellation.js";
import { canRate } from "../../../src/modules/alerts/history.js";
import { FirestoreAlertRepository } from "../../../src/modules/alerts/infra/firestoreAlertRepository.js";
import { FirestoreCancellationStore } from "../../../src/modules/alerts/infra/firestoreCancellationStore.js";
import { NominatimAddress } from "../../../src/modules/alerts/infra/nominatimAddress.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";

const KEY = "pedido-0001";
let fake: FakeFirestore;
let now: number;
const clock = { now: () => now };
const admins = { isAdmin: async (uid: string) => uid === "adm" };
let lookups: unknown[];
const make = () => {
  const db = fake.asFirestore();
  const store = new FirestoreCancellationStore(db);
  const alerts = new FirestoreAlertRepository(db);
  const lookup = { addressOf: async (p: unknown) => { lookups.push(p); return "Rua A, Maceió"; } };
  return { db, alerts, cancel: new CancelAlerts(alerts, store, clock), justify: new JustifyCancellation(store), staff: new SuspiciousCancellations(admins, store, lookup, clock) };
};
const doc = () => fake.store.get(`alertCancellations/${KEY}`);

beforeEach(async () => {
  now = NOW;
  lookups = [];
  fake = new FakeFirestore(() => NOW);
  fake.store.set("points/loja", { name: "Padaria" });
  await make().alerts.createIfAbsent({ id: `${KEY}_loja`, fromUid: "ana", fromName: "Ana", toType: "company", toUid: "loja", lat: -9.5, lng: -35.7 });
  // O trajeto andou; o alerta saiu da primeira leitura.
  fake.store.set(`alerts/${KEY}_loja/locations/b`, { lat: -9.9, lng: -35.9, recordedAt: Timestamp.fromMillis(NOW + 60_000) });
  fake.store.set(`alerts/${KEY}_loja/locations/a`, { lat: -9.55, lng: -35.75, recordedAt: Timestamp.fromMillis(NOW) });
});

describe("cancelamento com justificativa", () => {
  it("guarda de onde o alerta saiu antes de apagar o trajeto, e não deixa avaliar", async () => {
    const { cancel, alerts } = make();
    assert.deepEqual(await cancel.execute("ana", KEY, true), { closed: 1, reasonAsked: true });
    assert.equal(doc()?.lat, -9.55);
    assert.equal(doc()?.pointName, "Padaria");
    assert.equal(fake.store.get(`alerts/${KEY}_loja`)?.lat, undefined);
    assert.equal(canRate((await alerts.sentAlerts("ana"))[0]!, NOW), false);
    assert.deepEqual(await cancel.execute("ana", KEY, true), { closed: 0, reasonAsked: true }, "repetir não perde a pergunta");
  });

  it("\"Estou em segurança\" e apps antigos não registram nada", async () => {
    const { cancel, alerts } = make();
    assert.deepEqual(await cancel.execute("ana", KEY), { closed: 1, reasonAsked: false });
    assert.equal(doc(), undefined);
    assert.equal(canRate((await alerts.sentAlerts("ana"))[0]!, NOW), true);
  });

  it("justificou: o lugar é apagado e a administração não vê nada", async () => {
    const { cancel, justify, staff } = make();
    await cancel.execute("ana", KEY, true);
    assert.deepEqual(await justify.execute("ana", KEY, "  Toquei sem querer "), { justified: true });
    assert.equal(doc()?.justification, "Toquei sem querer");
    assert.equal(doc()?.lat, undefined);
    now += JUSTIFY_WITHIN_MS;
    assert.deepEqual(await staff.list("adm"), []);
  });

  it("não quis justificar: aparece na hora, com o endereço guardado", async () => {
    const { cancel, justify, staff } = make();
    await cancel.execute("ana", KEY, true);
    assert.deepEqual(await staff.list("adm"), [], "ainda pode justificar");
    assert.deepEqual(await justify.execute("ana", KEY, null), { justified: false });
    const [found] = await staff.list("adm");
    assert.equal(found?.address, "Rua A, Maceió");
    await staff.list("adm");
    assert.equal(lookups.length, 1, "o endereço só é buscado uma vez");
    await staff.review("adm", KEY, "forwarded");
    assert.equal((await staff.list("adm"))[0]?.review, "forwarded");
  });

  it("fechou o app sem responder: aparece depois do prazo", async () => {
    const { cancel, staff } = make();
    await cancel.execute("ana", KEY, true);
    now += JUSTIFY_WITHIN_MS;
    assert.equal((await staff.list("adm")).length, 1);
  });

  it("recusa quem não é dona, quem não é admin e dados inválidos", async () => {
    const { cancel, justify, staff } = make();
    await cancel.execute("ana", KEY, true);
    await assert.rejects(justify.execute("bia", KEY, "x"), { status: 404 });
    await assert.rejects(justify.execute("ana", KEY, 3), { status: 422 });
    await assert.rejects(justify.execute("ana", KEY, "x".repeat(501)), { status: 422 });
    await assert.rejects(staff.list("pesquisadora"), { status: 403 });
    await assert.rejects(staff.review("adm", KEY, "open"), { status: 422 });
    await assert.rejects(staff.review("adm", KEY, "dismissed"), { status: 404 }, "ainda no prazo dela");
  });

  it("limpar o histórico tira a pessoa, mas não o lugar sem explicação", async () => {
    const { db, cancel, justify } = make();
    await cancel.execute("ana", KEY, true);
    const clear = new ClearHistory(new FirestorePersonalDataStore(db));
    await clear.execute("ana");
    assert.equal(doc()?.fromUid, null);
    assert.equal(doc()?.lat, -9.55);
    fake.store.set(`alertCancellations/${KEY}`, { ...doc(), fromUid: "ana" });
    await justify.execute("ana", KEY, "Estou bem");
    await clear.execute("ana");
    assert.equal(doc(), undefined);
  });
});

describe("NominatimAddress", () => {
  it("manda só a posição arredondada", async () => {
    let asked = "";
    const fetcher = (async (url: URL) => { asked = String(url); return Response.json({ display_name: "Rua B" }); }) as unknown as typeof fetch;
    assert.equal(await new NominatimAddress("https://mapa.test/reverse", fetcher).addressOf({ lat: -9.5512345, lng: -35.7512345 }), "Rua B");
    assert.match(asked, /lat=-9\.5512&lon=-35\.7512/);
  });
  it("sem resposta boa, fica sem endereço", async () => {
    assert.equal(await new NominatimAddress("https://mapa.test/r", (async () => new Response("", { status: 500 })) as typeof fetch).addressOf({ lat: 1, lng: 1 }), null);
  });
});
