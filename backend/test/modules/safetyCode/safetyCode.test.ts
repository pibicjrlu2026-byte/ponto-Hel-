import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { CODE_WINDOW_MS, codeForWindow, matchesSafetyCode, PREVIOUS_CODE_GRACE_MS, safetyCodeAt, windowIndex } from "../../../src/modules/safetyCode/code.js";
import { GetSafetyCode, SafetyCodeRejectedError } from "../../../src/modules/safetyCode/getSafetyCode.js";
import { FirestorePointSecrets } from "../../../src/modules/safetyCode/infra/firestorePointSecrets.js";
import { FirestoreSafetyCodeAccess } from "../../../src/modules/safetyCode/infra/firestoreSafetyCodeAccess.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";

const SECRET = Buffer.alloc(32, 7);
const OTHER_SECRET = Buffer.alloc(32, 8);
/** Início de uma janela, para testar a troca com precisão. */
const START = windowIndex(NOW) * CODE_WINDOW_MS;
const MINUTE = 60_000;

describe("código de segurança", () => {
  it("tem 4 dígitos, é estável na janela e muda na seguinte", () => {
    const a = safetyCodeAt(SECRET, START + MINUTE * 6);
    assert.match(a.code, /^\d{4}$/);
    assert.equal(safetyCodeAt(SECRET, START + CODE_WINDOW_MS - 1).code, a.code);
    assert.equal(a.expiresInS, 24 * 60);
    assert.equal(a.rotatesEveryS, 30 * 60);
    const codes = new Set(Array.from({ length: 20 }, (_, i) => codeForWindow(SECRET, windowIndex(START) + i)));
    assert.ok(codes.size > 15, "códigos das janelas seguintes variam");
  });
  it("depende do segredo do ponto", () => {
    const mine = Array.from({ length: 5 }, (_, i) => codeForWindow(SECRET, i));
    const other = Array.from({ length: 5 }, (_, i) => codeForWindow(OTHER_SECRET, i));
    assert.notDeepEqual(mine, other);
  });
  it("aceita o anterior só nos primeiros minutos depois da troca", () => {
    const previous = codeForWindow(SECRET, windowIndex(START) - 1);
    const justRotated = safetyCodeAt(SECRET, START + MINUTE);
    assert.equal(justRotated.previousCode, previous);
    assert.equal(justRotated.previousExpiresInS, 4 * 60);
    assert.ok(matchesSafetyCode(SECRET, previous, START + MINUTE));
    assert.ok(matchesSafetyCode(SECRET, ` ${justRotated.code.slice(0, 2)} ${justRotated.code.slice(2)} `, START + MINUTE));
    assert.equal(safetyCodeAt(SECRET, START + PREVIOUS_CODE_GRACE_MS).previousCode, null);
    assert.equal(safetyCodeAt(SECRET, START + PREVIOUS_CODE_GRACE_MS).previousExpiresInS, 0);
    if (previous !== justRotated.code) assert.ok(!matchesSafetyCode(SECRET, previous, START + PREVIOUS_CODE_GRACE_MS));
    assert.ok(!matchesSafetyCode(SECRET, "", START));
  });
});

describe("GetSafetyCode", () => {
  let fake: FakeFirestore;
  let clockNow = START + MINUTE * 10;
  const useCase = () => new GetSafetyCode(new FirestorePointSecrets(fake.asFirestore()), new FirestoreSafetyCodeAccess(fake.asFirestore()), { now: () => clockNow });
  const denied = (reason: string) => (e: unknown) => e instanceof SafetyCodeRejectedError && e.reason === reason;

  beforeEach(() => {
    clockNow = START + MINUTE * 10;
    fake = new FakeFirestore(() => clockNow);
    fake.store.set("points/loja", { name: "Padaria", status: "liberado" });
    fake.store.set("points/pendente", { name: "Nova", status: "pending" });
  });

  it("a dona do ponto vê; o segredo é criado uma vez e o código não é gravado", async () => {
    const first = await useCase().execute("loja", "loja");
    const saved = fake.store.get("pointSecrets/loja");
    assert.equal(typeof saved?.secret, "string");
    assert.deepEqual(Object.keys(saved ?? {}).sort(), ["createdAt", "secret"]);
    assert.deepEqual(await useCase().execute("loja", "loja"), first);
    await assert.rejects(useCase().execute("pendente", "pendente"), denied("not_approved"));
  });
  it("quem tem alerta aberto para o ponto vê o mesmo código; outras contas não", async () => {
    fake.store.set("alerts/k1_loja", { fromUid: "ana", toUid: "loja", toType: "company", status: "open", createdAt: { toMillis: () => clockNow - MINUTE } });
    fake.store.set("alerts/k2_loja", { fromUid: "bia", toUid: "loja", toType: "company", status: "closed", createdAt: { toMillis: () => clockNow - MINUTE } });
    fake.store.set("alerts/k3_bia", { fromUid: "caio", toUid: "loja", toType: "contact", status: "open", createdAt: { toMillis: () => clockNow - MINUTE } });
    fake.store.set("alerts/k4_loja", { fromUid: "duda", toUid: "loja", toType: "company", status: "open", createdAt: { toMillis: () => clockNow - 3 * 60 * MINUTE } });
    const owner = await useCase().execute("loja", "loja");
    assert.equal((await useCase().execute("ana", "loja")).code, owner.code);
    for (const uid of ["bia", "caio", "duda", "estranho"]) await assert.rejects(useCase().execute(uid, "loja"), denied("forbidden"));
    await assert.rejects(useCase().execute("ana", "outro"), denied("forbidden"));
  });
  it("a equipe do ponto vê o mesmo código (issue #150); equipe de outro ponto não", async () => {
    fake.store.set("staff/caixa", { pointUid: "loja", name: "Caixa" });
    fake.store.set("staff/outra", { pointUid: "pendente", name: "Outra" });
    const owner = await useCase().execute("loja", "loja");
    assert.equal((await useCase().execute("caixa", "loja")).code, owner.code);
    await assert.rejects(useCase().execute("caixa", "outro"), denied("forbidden"));
    await assert.rejects(useCase().execute("outra", "loja"), denied("forbidden"));
    await assert.rejects(useCase().execute("outra", "pendente"), denied("not_approved"));
  });
  it("alerta novo, sem fromUid no documento, é achado pelo índice alertSenders (issue #149)", async () => {
    fake.store.set("alerts/k5_loja", { toUid: "loja", toType: "company", status: "open", createdAt: { toMillis: () => clockNow - MINUTE } });
    fake.store.set("alertSenders/k5_loja", { fromUid: "eva", toType: "company" });
    const owner = await useCase().execute("loja", "loja");
    assert.equal((await useCase().execute("eva", "loja")).code, owner.code);
    await assert.rejects(useCase().execute("bia", "loja"), denied("forbidden"));
  });
  it("muda na janela seguinte", async () => {
    const now = await useCase().execute("loja", "loja");
    clockNow += CODE_WINDOW_MS;
    const next = await useCase().execute("loja", "loja");
    assert.equal(next.previousCode, null);
    assert.equal(next.code, codeForWindow(Buffer.from(fake.store.get("pointSecrets/loja")!.secret as string, "base64"), windowIndex(clockNow)));
    assert.notEqual(now.expiresInS, 0);
  });
  it("na corrida para criar o segredo, vale o primeiro gravado", async () => {
    let calls = 0;
    const racing = {
      doc: () => ({
        get: async () => (calls++ === 0 ? { exists: false, get: () => undefined } : { exists: true, get: () => SECRET.toString("base64") }),
        create: async () => { throw Object.assign(new Error("existe"), { code: 6 }); },
      }),
    };
    assert.deepEqual(Buffer.from(await new FirestorePointSecrets(racing as never).secretFor("loja")), SECRET);
    const broken = { doc: () => ({ get: async () => ({ exists: false }), create: async () => { throw new Error("rede"); } }) };
    await assert.rejects(new FirestorePointSecrets(broken as never).secretFor("loja"));
  });
});
