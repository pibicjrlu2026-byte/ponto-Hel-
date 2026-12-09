import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { toProblemResponse } from "../../../src/app/errorMapper.js";
import { FirestoreProfileRepository } from "../../../src/modules/account/infra/firestoreProfileRepository.js";
import { ConfirmVerificationCode } from "../../../src/modules/emailVerification/confirmVerificationCode.js";
import { EmailVerificationRejectedError, type EmailVerificationRejection } from "../../../src/modules/emailVerification/emailVerificationError.js";
import { GetVerificationStatus } from "../../../src/modules/emailVerification/getVerificationStatus.js";
import { FirestoreEmailVerificationStore } from "../../../src/modules/emailVerification/infra/firestoreEmailVerificationStore.js";
import { SendVerificationCode } from "../../../src/modules/emailVerification/sendVerificationCode.js";
import {
  CODE_TTL_MS,
  codeMatches,
  decideConfirmation,
  MAX_CODE_ATTEMPTS,
  newVerificationCode,
  parseCode,
  RESEND_COOLDOWN_MS,
  resendWaitMs,
  verificationEmail,
  type PendingVerification,
} from "../../../src/modules/emailVerification/verificationCode.js";
import { disabledEmailSender } from "../../../src/modules/passwordReset/infra/smtpEmailSender.js";
import type { EmailSender } from "../../../src/modules/passwordReset/ports.js";
import type { EmailMessage } from "../../../src/modules/passwordReset/recovery.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";

let now: number;
let fake: FakeFirestore;
let sent: EmailMessage[];
const clock = { now: () => now };
const mailer: EmailSender = { configured: true, send: async (m) => void sent.push(m) };

beforeEach(() => {
  now = NOW;
  fake = new FakeFirestore(() => now);
  sent = [];
  fake.store.set("users/padaria", { name: "Padaria", role: "company" });
  fake.store.set("users/ana", { name: "Ana", role: "user" });
});

const store = () => new FirestoreEmailVerificationStore(fake.asFirestore());
const send = (sender = mailer) => new SendVerificationCode(new FirestoreProfileRepository(fake.asFirestore()), store(), sender, clock, () => 42);
const confirm = () => new ConfirmVerificationCode(store(), clock);
const status = () => new GetVerificationStatus(store(), clock);
const rejected = (reason: EmailVerificationRejection) => (e: unknown) => e instanceof EmailVerificationRejectedError && e.reason === reason;

describe("código de confirmação (regras puras, issue #181)", () => {
  it("6 números; no banco ficam só sal e resumo; confere em tempo constante", () => {
    const a = newVerificationCode(() => 7);
    assert.equal(a.code, "000007");
    assert.ok(!a.codeHash.includes("000007"));
    assert.equal(codeMatches("000007", a.salt, a.codeHash), true);
    assert.equal(codeMatches("000008", a.salt, a.codeHash), false);
    assert.notEqual(newVerificationCode(() => 7).codeHash, a.codeHash, "sal novo a cada código");
    assert.match(newVerificationCode().code, /^\d{6}$/);
  });
  it("aceita só 6 números, com ou sem espaço", () => {
    assert.equal(parseCode("123 456"), "123456");
    for (const bad of ["12345", "1234567", "abcdef", "", 123456, null]) assert.equal(parseCode(bad), null, String(bad));
  });
  it("decide: certo, errado, vencido, sem código e sem tentativas", () => {
    const { code, salt, codeHash } = newVerificationCode(() => 123456);
    const p: PendingVerification = { email: "a@b.com", codeHash, salt, expiresAtMs: NOW + CODE_TTL_MS, attempts: 0, sentAtMs: NOW };
    assert.deepEqual(decideConfirmation(p, code, NOW), { outcome: "verified", email: "a@b.com" });
    assert.deepEqual(decideConfirmation(p, "000000", NOW), { outcome: "wrong_code" });
    assert.deepEqual(decideConfirmation(p, code, NOW + CODE_TTL_MS), { outcome: "expired" });
    assert.deepEqual(decideConfirmation(null, code, NOW), { outcome: "no_code" });
    assert.deepEqual(decideConfirmation({ ...p, attempts: MAX_CODE_ATTEMPTS }, code, NOW), { outcome: "too_many_attempts" });
    assert.deepEqual(decideConfirmation({ ...p, attempts: MAX_CODE_ATTEMPTS - 1 }, "000000", NOW), { outcome: "too_many_attempts" });
  });
  it("espera para reenviar e texto neutro", () => {
    const p = { email: "a@b.com", codeHash: "", salt: "", expiresAtMs: 0, attempts: 0, sentAtMs: NOW };
    assert.equal(resendWaitMs(p, NOW + 10_000), RESEND_COOLDOWN_MS - 10_000);
    assert.equal(resendWaitMs(p, NOW + RESEND_COOLDOWN_MS), 0);
    assert.equal(resendWaitMs(null, NOW), 0);
    const mail = verificationEmail("a@b.com", "123456");
    assert.match(mail.text, /123456/);
    assert.doesNotMatch(`${mail.subject}${mail.text}${mail.html}`, /Ponto|Hel[oô]|ajuda|apoio|viol[eê]ncia|mulher|alerta|acolhimento/i);
  });
});

describe("Confirme seu e-mail (casos de uso)", () => {
  it("envia o código, confere e marca a conta; o e-mail vira o de recuperação", async () => {
    const r = await send().execute("padaria", NOW, " Contato@Padaria.com.br ");
    assert.deepEqual(r, { email: "c***@p***.com.br", expiresInS: 900, resendInS: 60 });
    assert.equal(sent[0]?.to, "contato@padaria.com.br");
    assert.match(sent[0]!.text, /000042/);
    assert.ok(!JSON.stringify(fake.store.get("users/padaria/private/emailVerification")).includes("000042"), "o código não fica no banco");
    assert.deepEqual(await status().execute("padaria"), { verified: false, email: "c***@p***.com.br", resendInS: 60 });

    assert.deepEqual(await confirm().execute("padaria", "000 042"), { verified: true, email: "c***@p***.com.br" });
    assert.equal(fake.store.has("users/padaria/private/emailVerification"), false);
    assert.equal(fake.store.get("users/padaria/private/recovery")?.email, "contato@padaria.com.br");
    assert.ok(fake.store.get("users/padaria/private/recovery")?.verifiedAt);
    assert.ok(fake.store.get("users/padaria")?.emailVerifiedAt);
    assert.equal(fake.store.get("users/padaria")?.name, "Padaria", "o perfil continua igual");
    assert.deepEqual(await status().execute("padaria"), { verified: true, email: "c***@p***.com.br", resendInS: 0 });
    await assert.rejects(confirm().execute("padaria", "000042"), rejected("no_code"), "uso único");
  });
  it("trocar o e-mail já confirmado (Minha conta): o antigo vale até o código do novo ser confirmado", async () => {
    await send().execute("padaria", NOW, "contato@padaria.com.br");
    await confirm().execute("padaria", "000042");
    await send().execute("padaria", NOW, "novo@padaria.com.br");
    assert.equal(sent[1]?.to, "novo@padaria.com.br");
    assert.equal(fake.store.get("users/padaria/private/recovery")?.email, "contato@padaria.com.br", "sem o código, nada muda");
    assert.equal((await status().execute("padaria")).verified, true);
    await assert.rejects(confirm().execute("padaria", "000043"), rejected("wrong_code"));
    assert.equal(fake.store.get("users/padaria/private/recovery")?.email, "contato@padaria.com.br");
    assert.deepEqual(await confirm().execute("padaria", "000042"), { verified: true, email: "n***@p***.com.br" });
    assert.equal(fake.store.get("users/padaria/private/recovery")?.email, "novo@padaria.com.br");
  });
  it("código errado conta tentativa; na 5ª o código deixa de valer", async () => {
    await send().execute("padaria", NOW, "contato@padaria.com.br");
    for (let i = 1; i < MAX_CODE_ATTEMPTS; i++) {
      await assert.rejects(confirm().execute("padaria", "999999"), rejected("wrong_code"));
      assert.equal(fake.store.get("users/padaria/private/emailVerification")?.attempts, i);
    }
    await assert.rejects(confirm().execute("padaria", "999999"), rejected("too_many_attempts"));
    await assert.rejects(confirm().execute("padaria", "000042"), rejected("no_code"));
    assert.equal(fake.store.get("users/padaria")?.emailVerifiedAt, undefined);
  });
  it("código vence em 15 minutos", async () => {
    await send().execute("padaria", NOW, "contato@padaria.com.br");
    now += CODE_TTL_MS;
    await assert.rejects(confirm().execute("padaria", "000042"), rejected("expired"));
    await assert.rejects(confirm().execute("padaria", "abc"), rejected("invalid_code"));
  });
  it("reenviar só depois de 1 minuto; o código novo substitui o antigo", async () => {
    await send().execute("padaria", NOW, "contato@padaria.com.br");
    await assert.rejects(send().execute("padaria", NOW, "outro@padaria.com.br"), rejected("too_soon"));
    now += RESEND_COOLDOWN_MS;
    await send().execute("padaria", NOW, "outro@padaria.com.br");
    assert.equal(fake.store.get("users/padaria/private/emailVerification")?.email, "outro@padaria.com.br");
  });
  it("sem SMTP configurado falha com not_configured e responde 503 com o texto do app", async () => {
    const err = await send(disabledEmailSender).execute("padaria", NOW, "contato@padaria.com.br").catch((e: unknown) => e);
    assert.ok(rejected("not_configured")(err));
    const res = toProblemResponse(err, undefined, () => undefined);
    assert.equal(res.status, 503);
    assert.equal(((await res.json()) as { title: string }).title, "Não deu para enviar o código agora. Tente mais tarde.");
    assert.equal(fake.store.has("users/padaria/private/emailVerification"), false);
  });
  it("falha no envio apaga o pedido", async () => {
    const broken: EmailSender = { configured: true, send: async () => { throw new Error("smtp"); } };
    await assert.rejects(send(broken).execute("padaria", NOW, "contato@padaria.com.br"), rejected("send_failed"));
    assert.equal(fake.store.has("users/padaria/private/emailVerification"), false);
  });
  it("só estabelecimento; e-mail inválido recusado; trocar e-mail confirmado pede login recente", async () => {
    await assert.rejects(send().execute("ana", NOW, "ana@gmail.com"), rejected("not_company"));
    await assert.rejects(send().execute("ninguem", NOW, "x@gmail.com"), rejected("not_company"));
    await assert.rejects(send().execute("padaria", NOW, "padaria"), rejected("invalid_email"));
    fake.store.set("users/padaria", { name: "Padaria", role: "company", emailVerifiedAt: NOW });
    await assert.rejects(send().execute("padaria", NOW - 10 * 60_000, "novo@padaria.com.br"), rejected("stale_login"));
    assert.equal((await send().execute("padaria", NOW, "novo@padaria.com.br")).email, "n***@p***.com.br");
  });
});
