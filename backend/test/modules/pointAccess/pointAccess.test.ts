import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { SavePoint } from "../../../src/modules/accreditation/savePoint.js";
import { FirestoreAccreditationRepository } from "../../../src/modules/accreditation/infra/firestoreAccreditationRepository.js";
import { RegisterAccount } from "../../../src/modules/accountRegistration/registerAccount.js";
import { FirestoreAccountRegistrationStore } from "../../../src/modules/accountRegistration/infra/firestoreAccountRegistrationStore.js";
import { loginIdFromDocument } from "../../../src/modules/authentication/documentId.js";
import { HmacIdentityFingerprint } from "../../../src/modules/authentication/identityFingerprint.js";
import { PrefixInviteRoleResolver } from "../../../src/modules/invites/inviteRoleResolver.js";
import { FirestorePointAccessStore } from "../../../src/modules/pointAccess/infra/firestorePointAccessStore.js";
import { ManagePointAccess, temporaryPassword } from "../../../src/modules/pointAccess/pointAccess.js";
import { FirestoreLoginDocumentStore } from "../../../src/modules/account/infra/firestoreLoginDocumentStore.js";
import { ManageDrafts } from "../../../src/modules/pointRegistry/drafts.js";
import { FirestoreDraftStore } from "../../../src/modules/pointRegistry/infra/firestoreDraftStore.js";
import { FirestoreRegistryStore } from "../../../src/modules/pointRegistry/infra/firestoreRegistryStore.js";
import { RegisterPoint } from "../../../src/modules/pointRegistry/registry.js";
import { HttpError } from "../../../src/shared/http/httpError.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";

const CNPJ = "11222333000181";
const CPF = "52998224725";
const clock = { now: () => NOW };
const access = { isAdmin: async (u: string) => u === "adm", isStaff: async (u: string) => ["adm", "ana", "bia"].includes(u) };
const form = (over: Record<string, unknown> = {}) => ({ id: "cadastro-0001", name: "Padaria Sol", shopType: "padaria", hours: "comercial", staff: "2a5", womenOnStaff: "sim", adhesion: 4, phone: "8233334444", cnpj: CNPJ, address: { street: "Rua A", number: "10", district: "Centro", city: "Maceió", state: "AL" }, ...over });
const draftForm = { name: "Padaria", shopType: "padaria", schedule: [], staff: "", womenOnStaff: "", adhesion: null, postalCode: "", street: "", number: "", district: "", city: "Maceió", state: "AL", phone: "", email: "", cnpj: "", notes: "" };
const status = (n: number) => (e: unknown) => e instanceof HttpError && e.status === n;

let fake: FakeFirestore;
let users: Map<string, { uid: string; password: string; lastLoginMs: number | null }>;
const logins = {
  fail: false,
  async createUser(email: string, password: string) {
    if (logins.fail) throw new Error("fora do ar");
    const uid = `conta${users.size + 1}`;
    users.set(email, { uid, password, lastLoginMs: null });
    return { uid };
  },
  async getUserByEmail(email: string) {
    const u = users.get(email);
    if (!u) throw Object.assign(new Error("x"), { code: "auth/user-not-found" });
    return { uid: u.uid };
  },
  async updateUser(uid: string, { password }: { password: string }) { for (const u of users.values()) if (u.uid === uid) u.password = password; },
  async lookupMany(uids: string[]) { return [...users.values()].filter((u) => uids.includes(u.uid)); },
};
const locator = { execute: async () => null as { lat: number; lng: number } | null };
const setup = () => {
  const db = fake.asFirestore();
  const points = new ManagePointAccess(access, new FirestorePointAccessStore(db, "chave"), logins, new HmacIdentityFingerprint("k"), clock, "maceio", new FirestoreLoginDocumentStore(db, "chave"));
  const draftStore = new FirestoreDraftStore(db);
  return { points, drafts: new ManageDrafts(access, draftStore, clock), register: new RegisterPoint(access, new FirestoreRegistryStore(db), locator, clock, "maceio", points, draftStore) };
};

beforeEach(() => {
  fake = new FakeFirestore(() => NOW);
  users = new Map();
  logins.fail = false;
  fake.store.set("users/ana", { name: "Ana", role: "user" });
});

describe("senha do primeiro login", () => {
  it("a senha provisória segue a regra do app e não tem letra que confunde", () => {
    for (let i = 0; i < 30; i++) assert.match(temporaryPassword(), /^[a-hjkmnp-z]{4}-[2-9]{4}-[a-hjkmnp-z]{4}$/);
  });

  it("cadastro com CNPJ cria a conta e o ponto em análise, mesmo sem localização", async () => {
    const s = setup();
    const { access: info } = await s.register.execute("ana", form());
    const login = users.get(loginIdFromDocument(CNPJ))!;
    assert.deepEqual(info, { document: CNPJ, password: login.password });
    const point = fake.store.get(`points/${login.uid}`)!;
    assert.deepEqual([point.name, point.status, point.activity, point.phone, point.cnpj, "lat" in point], ["Padaria Sol", "pending", "Padaria", "8233334444", CNPJ, false]);
    assert.equal(fake.store.get("mappedShops/cadastro-0001")?.pointUid, login.uid);
    assert.ok(!JSON.stringify([...fake.store]).includes(login.password), "a senha só fica cifrada");
    // Reenviar (resposta perdida) devolve a mesma senha, sem outra conta.
    assert.deepEqual((await s.register.execute("ana", form())).access, info);
    assert.equal(users.size, 1);
  });

  it("falha ao criar a conta não perde o cadastro: reenviar termina", async () => {
    const s = setup();
    logins.fail = true;
    await assert.rejects(s.register.execute("ana", form()));
    logins.fail = false;
    const again = await s.register.execute("ana", form());
    assert.equal(again.created, false);
    assert.ok(again.access);
  });

  it("CNPJ que já tem conta é recusado antes de gravar", async () => {
    const s = setup();
    users.set(loginIdFromDocument(CNPJ), { uid: "loja", password: "x", lastLoginMs: NOW });
    fake.store.set("users/loja", { name: "Loja", role: "company" });
    await assert.rejects(s.register.execute("ana", form()), status(409));
    assert.equal(fake.store.has("mappedShops/cadastro-0001"), false);
  });

  it("só quem cadastrou e a administração veem, e some no primeiro login", async () => {
    const s = setup();
    const { access: info } = await s.register.execute("ana", form());
    const { uid } = users.get(loginIdFromDocument(CNPJ))!;
    assert.deepEqual(await s.points.read("adm", uid), info);
    assert.deepEqual(await s.points.read("ana", uid), info);
    await assert.rejects(s.points.read("bia", uid), status(403));
    await assert.rejects(s.points.read("usuaria", uid), status(403));
    assert.deepEqual(await s.points.start(uid, {}), { temporaryPassword: true, needsConsent: true });
    assert.equal(await s.points.read("adm", uid), null);
    assert.deepEqual(await s.points.start(uid, { consent: true }), { temporaryPassword: true, needsConsent: false });
    assert.deepEqual(await s.points.start(uid, { passwordChanged: true }), { temporaryPassword: false, needsConsent: false });
    assert.ok(fake.store.get(`users/${uid}`)?.consentAt instanceof Timestamp);
  });

  it("login feito sem o app avisar também apaga a senha", async () => {
    const s = setup();
    await s.register.execute("ana", form());
    const login = users.get(loginIdFromDocument(CNPJ))!;
    // O Firebase pode marcar a própria criação da conta como acesso: isso não apaga a senha.
    login.lastLoginMs = NOW;
    assert.ok(await s.points.read("adm", login.uid));
    login.lastLoginMs = NOW + 1;
    assert.equal(await s.points.read("adm", login.uid), null);
    assert.equal(fake.store.has(`firstAccess/${login.uid}`), false);
  });

  it("cadastro sem CNPJ ganha acesso depois; CPF não fica guardado", async () => {
    const s = setup();
    assert.equal((await s.register.execute("ana", form({ cnpj: "" }))).access, null);
    await assert.rejects(s.points.issue("bia", "cadastro-0001", CPF), status(403));
    await assert.rejects(s.points.issue("ana", "cadastro-0001", "123"), status(422));
    const info = await s.points.issue("ana", "cadastro-0001", CPF);
    assert.equal(info?.document, null);
    assert.ok(!JSON.stringify([...fake.store]).includes(CPF));
  });
});

describe("o ponto já nasce no cadastro", () => {
  const registration = () => new RegisterAccount(new FirestoreAccountRegistrationStore(fake.asFirestore()), clock, new PrefixInviteRoleResolver(), new HmacIdentityFingerprint("k"), { territory: "maceio", locator });
  it("criar a conta cria o ponto em análise, sem outro cadastro", async () => {
    await registration().execute("loja", loginIdFromDocument(CNPJ), { name: "Loja", role: "company", document: CNPJ, consent: true, address: "Rua B, 5, Centro" });
    const p = fake.store.get("points/loja")!;
    assert.deepEqual([p.name, p.address, p.status, p.cnpj, "lat" in p], ["Loja", "Rua B, 5, Centro", "pending", CNPJ, false]);
  });
  it("conta antiga sem ponto passa a ter um ao entrar; usuária não", async () => {
    const s = setup();
    fake.store.set("users/velha", { name: "Empresa", role: "company", consentVersion: "2026-12" });
    fake.store.set("points/velha", { cnpj: CNPJ });
    assert.deepEqual(await s.points.start("velha", {}), { temporaryPassword: false, needsConsent: false });
    assert.deepEqual([fake.store.get("points/velha")?.name, fake.store.get("points/velha")?.cnpj, fake.store.get("points/velha")?.status], ["Empresa", CNPJ, "pending"]);
    await assert.rejects(s.points.start("ana", {}), status(403));
  });
  it("salvar sem localização usa o endereço ou mantém a posição que já existe", async () => {
    const db = fake.asFirestore();
    const body = { name: "Loja", address: "Rua C" };
    fake.store.set("users/loja", { name: "Loja", role: "company" });
    const save = (found: { lat: number; lng: number } | null) => new SavePoint(new FirestoreAccreditationRepository(db), clock, "maceio", { execute: async () => found }).execute("loja", body);
    assert.equal((await save(null)).outcome, "created");
    assert.equal("lat" in fake.store.get("points/loja")!, false);
    await save({ lat: -9.5, lng: -35.7 });
    assert.equal(fake.store.get("points/loja")?.lat, -9.5);
    await save(null);
    assert.equal(fake.store.get("points/loja")?.lat, -9.5);
    fake.store.set("points/loja", { ...fake.store.get("points/loja"), status: "liberado" });
    assert.equal((await save(null)).outcome, "unchanged");
  });
});

describe("rascunhos de cadastro", () => {
  const draft = (over: Record<string, unknown> = {}) => ({ id: "rascunho-01", step: 1, form: draftForm, position: null, ...over });
  it("só quem começou e a administração veem; a autoria não muda", async () => {
    const s = setup();
    await s.drafts.save("ana", draft());
    assert.deepEqual((await s.drafts.list("ana")).map((d) => [d.id, d.name, d.step, d.mine]), [["rascunho-01", "Padaria", 1, true]]);
    assert.deepEqual(await s.drafts.list("bia"), []);
    assert.equal((await s.drafts.list("adm"))[0]?.createdByName, "Ana");
    await assert.rejects(s.drafts.list("usuaria"), status(403));
    await assert.rejects(s.drafts.save("bia", draft()), status(403));
    await assert.rejects(s.drafts.remove("bia", "rascunho-01"), status(403));
    await s.drafts.save("adm", draft({ step: 3 }));
    assert.equal((await s.drafts.list("ana"))[0]?.step, 3);
  });
  it("concluir apaga o rascunho e mantém quem começou como autora", async () => {
    const s = setup();
    await s.drafts.save("ana", draft({ id: "cadastro-0001" }));
    await assert.rejects(s.register.execute("bia", form()), status(403));
    await s.register.execute("adm", form());
    assert.equal(fake.store.get("mappedShops/cadastro-0001")?.createdBy, "ana");
    assert.deepEqual(await s.drafts.list("adm"), []);
  });
  it("recusa campos fora do formato e descarta os desconhecidos", async () => {
    const s = setup();
    for (const bad of [{ id: "x" }, { form: { ...draftForm, name: "a".repeat(81) } }, { form: { ...draftForm, schedule: [{ days: [9], open: "1", close: "2" }] } }, { form: null }]) await assert.rejects(s.drafts.save("ana", draft(bad)), status(422));
    await s.drafts.save("ana", draft({ form: { ...draftForm, extra: "x" } }));
    assert.equal("extra" in (await s.drafts.list("ana"))[0]!.form, false);
  });
});
