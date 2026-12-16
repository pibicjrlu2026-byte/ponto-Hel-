import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { toProblemResponse } from "../../../src/app/errorMapper.js";
import { FieldworkRejectedError, type FieldworkRejection } from "../../../src/modules/fieldwork/fieldworkError.js";
import { FirestoreFieldworkStore } from "../../../src/modules/fieldwork/infra/firestoreFieldworkStore.js";
import { newInviteCode, RESEND_COOLDOWN_MS, shopInviteEmail } from "../../../src/modules/fieldwork/invite.js";
import { ListPreparingShops, ListShopStages } from "../../../src/modules/fieldwork/listShopStages.js";
import { SendShopInvite } from "../../../src/modules/fieldwork/sendShopInvite.js";
import { EMAIL_VERIFICATION_REQUIRED, publicStage, shopStage, type ShopFacts } from "../../../src/modules/fieldwork/stage.js";
import { disabledEmailSender } from "../../../src/modules/passwordReset/infra/smtpEmailSender.js";
import type { EmailSender } from "../../../src/modules/passwordReset/ports.js";
import type { EmailMessage } from "../../../src/modules/passwordReset/recovery.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";

const APP = "https://exemplo.test/app.apk";
let now: number;
let fake: FakeFirestore;
let sent: EmailMessage[];
const clock = { now: () => now };
const mailer: EmailSender = { configured: true, send: async (m) => void sent.push(m) };
const rejected = (reason: FieldworkRejection) => (e: unknown) => e instanceof FieldworkRejectedError && e.reason === reason;

const shop = (extra: Record<string, unknown> = {}) => ({
  createdBy: "bia",
  createdByName: "Bia",
  shopName: "Padaria Sol",
  neighborhood: "Farol",
  shopEmail: "contato@padariasol.test",
  status: "pending",
  createdAt: Timestamp.fromMillis(NOW - 1000),
  ...extra,
});

beforeEach(() => {
  now = NOW;
  fake = new FakeFirestore(() => now);
  sent = [];
  fake.store.set("researchers/bia", { name: "Bia" });
  fake.store.set("researchers/caio", { name: "Caio" });
  fake.store.set("mappedShops/s1", shop());
});

const store = () => new FirestoreFieldworkStore(fake.asFirestore());
let seq = 0;
const send = (sender = mailer) => new SendShopInvite(store(), sender, clock, APP, () => seq++ % 32);

const facts = (f: Partial<ShopFacts>): ShopFacts => ({ visitStatus: "pending", inviteEmailSentAt: null, pointUid: null, emailVerified: false, point: null, ...f });
const trained = { version: 1, completedAt: NOW - 1000, score: 90, dueAt: null };

describe("etapa do comércio mapeado", () => {
  it("segue do convite até o mapa", () => {
    assert.equal(shopStage(facts({}), NOW), "convite_pendente");
    assert.equal(shopStage(facts({ inviteEmailSentAt: NOW }), NOW), "convite_enviado");
    // Versão de teste: sem e-mail confirmado, já vai para o cadastro do ponto.
    assert.equal(shopStage(facts({ pointUid: "p" }), NOW), EMAIL_VERIFICATION_REQUIRED ? "confirmando_email" : "cadastrando_ponto");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true }), NOW), "cadastrando_ponto");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "pending", training: null } }), NOW), "em_formacao");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "pending", training: trained } }), NOW), "aguardando_aprovacao");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "liberado", training: trained } }), NOW), "no_mapa");
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "bloqueado", training: trained } }), NOW), "nao_aprovado");
    assert.equal(shopStage(facts({ visitStatus: "rejected" }), NOW), "dados_recusados");
  });

  it("liberado com a formação vencida volta para a formação", () => {
    const expired = { ...trained, dueAt: NOW - 1 };
    assert.equal(shopStage(facts({ pointUid: "p", emailVerified: true, point: { status: "liberado", training: expired } }), NOW), "em_formacao");
  });

  it("a lista pública esconde quem está no mapa, recusado ou bloqueado", () => {
    assert.equal(publicStage("no_mapa"), null);
    assert.equal(publicStage("dados_recusados"), null);
    assert.equal(publicStage("nao_aprovado"), null);
    assert.equal(publicStage("convite_enviado"), "cadastrado");
    assert.equal(publicStage("cadastrando_ponto"), "criando_conta");
  });
});

describe("convite por e-mail para o comércio", () => {
  it("código no formato das regras de shopInvites", () => {
    for (let i = 0; i < 50; i++) assert.match(newInviteCode(), /^[A-HJ-NP-Z2-9]{8}$/);
  });

  it("o e-mail traz os passos, o código e o link do app", () => {
    const m = shopInviteEmail("a@b.test", "Padaria <Sol>", "ABCD2345", APP);
    assert.match(m.text, /Criar conta/);
    assert.match(m.text, /código de convite ABCD2345/);
    assert.match(m.text, /formação/);
    assert.ok(m.text.includes(APP));
    assert.ok(m.html.includes("Padaria &#60;Sol&#62;"), "escapa o nome no HTML");
    assert.ok(!m.html.includes("<Sol>"));
  });

  it("quem registrou envia; cria o convite e marca o envio", async () => {
    const result = await send().execute("bia", "s1");
    assert.equal(sent.length, 1);
    assert.equal(sent[0]?.to, "contato@padariasol.test");
    assert.match(result.code, /^[A-HJ-NP-Z2-9]{8}$/);
    assert.equal(result.email.includes("padariasol"), false, "devolve o e-mail mascarado");
    const invite = fake.store.get(`shopInvites/${result.code}`)!;
    assert.equal(invite.mappedShopId, "s1");
    const saved = fake.store.get("mappedShops/s1")!;
    assert.equal(saved.inviteCode, result.code);
    assert.equal((saved.inviteEmailSentAt as Timestamp).toMillis(), NOW);
  });

  it("reenvio de convite já usado ou vencido gera um código novo", async () => {
    for (const spoil of [{ usedBy: "loja" }, { expiresAt: Timestamp.fromMillis(NOW - 1) }]) {
      const first = await send().execute("bia", "s1");
      fake.store.set(`shopInvites/${first.code}`, { ...fake.store.get(`shopInvites/${first.code}`), ...spoil });
      now += RESEND_COOLDOWN_MS;
      const again = await send().execute("bia", "s1");
      assert.notEqual(again.code, first.code);
      assert.equal(fake.store.get("mappedShops/s1")?.inviteCode, again.code);
      now += RESEND_COOLDOWN_MS;
    }
  });

  it("reenvio usa o mesmo código, depois de uma pausa", async () => {
    const first = await send().execute("bia", "s1");
    await assert.rejects(send().execute("bia", "s1"), rejected("too_soon"));
    now += RESEND_COOLDOWN_MS;
    const second = await send().execute("bia", "s1");
    assert.equal(second.code, first.code);
    assert.equal(sent.length, 2);
  });

  it("recusa quem não é da equipe, outra pesquisadora, sem e-mail, já cadastrado ou recusado", async () => {
    await assert.rejects(send().execute("ana", "s1"), rejected("not_field_team"));
    await assert.rejects(send().execute("caio", "s1"), rejected("not_author"));
    await assert.rejects(send().execute("bia", "nada"), rejected("shop_not_found"));
    fake.store.set("mappedShops/s2", shop({ shopEmail: undefined }));
    await assert.rejects(send().execute("bia", "s2"), rejected("no_email"));
    fake.store.set("mappedShops/s3", shop({ pointUid: "p" }));
    await assert.rejects(send().execute("bia", "s3"), rejected("already_joined"));
    fake.store.set("mappedShops/s4", shop({ status: "rejected" }));
    await assert.rejects(send().execute("bia", "s4"), rejected("rejected"));
    assert.equal(sent.length, 0);
  });

  it("admin envia por qualquer registro", async () => {
    fake.store.set("admins/root", {});
    await send().execute("root", "s1");
    assert.equal(sent.length, 1);
  });

  it("sem SMTP: 503 com a orientação de passar o código pessoalmente, nada gravado", async () => {
    await assert.rejects(send(disabledEmailSender).execute("bia", "s1"), rejected("not_configured"));
    assert.equal(fake.store.get("mappedShops/s1")!.inviteEmailSentAt, undefined);
    const res = toProblemResponse(new FieldworkRejectedError("not_configured"));
    assert.equal(res.status, 503);
    assert.match((await res.json()).title, /pessoalmente/);
  });

  it("falha no envio não marca como enviado", async () => {
    const broken: EmailSender = { configured: true, send: async () => Promise.reject(new Error("smtp")) };
    await assert.rejects(send(broken).execute("bia", "s1"), rejected("send_failed"));
    assert.equal(fake.store.get("mappedShops/s1")!.inviteEmailSentAt, undefined);
  });
});

describe("etapas para a equipe e lista pública", () => {
  beforeEach(() => {
    fake.store.set("mappedShops/s2", shop({ shopName: "Farmácia Lua", neighborhood: "Gruta", status: "validated", pointUid: "lua" }));
    fake.store.set("users/lua", { role: "company", emailVerifiedAt: Timestamp.fromMillis(NOW) });
    fake.store.set("points/lua", { status: "pending", name: "Farmácia Lua" });
    fake.store.set("mappedShops/s3", shop({ shopName: "Mercado Mar", pointUid: "mar" }));
    fake.store.set("users/mar", { role: "company", emailVerifiedAt: Timestamp.fromMillis(NOW) });
    fake.store.set("points/mar", { status: "liberado", name: "Mercado Mar", training: { version: 1, completedAt: Timestamp.fromMillis(NOW - 1000), score: 90 } });
    fake.store.set("mappedShops/s4", shop({ shopName: "Loja Recusada", status: "rejected" }));
    fake.store.set("mappedShops/s5", shop({ shopName: undefined }));
    fake.store.set("mappedShops/s6", shop({ createdAt: Timestamp.fromMillis(NOW - 5000) }));
  });

  it("a equipe vê a etapa de cada registro", async () => {
    const rows = await new ListShopStages(store(), clock).execute("caio");
    const byId = Object.fromEntries(rows.map((r) => [r.id, r.stage]));
    assert.equal(byId.s1, "convite_pendente");
    assert.equal(byId.s2, "em_formacao");
    assert.equal(byId.s3, "no_mapa");
    assert.equal(byId.s4, "dados_recusados");
    await assert.rejects(new ListShopStages(store(), clock).execute("ana"), rejected("not_field_team"));
  });

  it("a lista pública mostra só nome, bairro e etapa de quem está a caminho, sem repetir", async () => {
    const shops = await new ListPreparingShops(store(), clock).execute();
    assert.deepEqual(shops, [
      { name: "Padaria Sol", neighborhood: "Farol", stage: "cadastrado", label: "Cadastrado pela equipe" },
      { name: "Farmácia Lua", neighborhood: "Gruta", stage: "em_formacao", label: "Em formação" },
    ]);
    for (const s of shops) assert.deepEqual(Object.keys(s).sort(), ["label", "name", "neighborhood", "stage"]);
  });
});
