import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { ConfirmPasswordReset } from "../../../src/modules/passwordReset/confirmPasswordReset.js";
import { FirestoreProfileRepository } from "../../../src/modules/account/infra/firestoreProfileRepository.js";
import { FirebaseLoginAccounts } from "../../../src/modules/passwordReset/infra/firebaseLoginAccounts.js";
import { FirestoreRecoveryStore } from "../../../src/modules/passwordReset/infra/firestoreRecoveryStore.js";
import { disabledEmailSender, emailSenderFromEnv, SmtpEmailSender, DEFAULT_MAIL_FROM } from "../../../src/modules/passwordReset/infra/smtpEmailSender.js";
import { ManageRecoveryEmail } from "../../../src/modules/passwordReset/manageRecoveryEmail.js";
import { PasswordResetRejectedError, type PasswordResetRejection } from "../../../src/modules/passwordReset/passwordResetError.js";
import type { EmailSender, LoginAccounts } from "../../../src/modules/passwordReset/ports.js";
import {
  isAcceptablePassword,
  documentKind,
  loginIdFromCpf,
  loginIdFromDocument,
  maskEmail,
  newResetToken,
  normalizeEmail,
  parseResetToken,
  RECENT_LOGIN_MS,
  RESET_TOKEN_TTL_MS,
  type EmailMessage,
} from "../../../src/modules/passwordReset/recovery.js";
import { RequestPasswordReset } from "../../../src/modules/passwordReset/requestPasswordReset.js";
import { passwordResetPageUrl } from "../../../src/shared/config.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { NOW } from "../../support/fakes.js";

const CPF = "529.982.247-25";
/** Mesmo valor do teste do app (mobile/src/features/auth/__tests__/cpf.test.ts): app e API derivam o mesmo login. */
const LOGIN_ID = "34ef98e717ebf24227be74dc277e4e411b66d30a@cpf.pontohelo.invalid";
/** Estabelecimento com CNPJ (issue #181); mesmo valor do teste do app (mobile/src/features/auth/__tests__/documentId.test.ts). */
const CNPJ = "11.222.333/0001-81";
const CNPJ_LOGIN_ID = "f22fe2aabe4bf9d7cc6e6a0cb669f5d9be3f6e23@cnpj.pontohelo.invalid";
const PAGE = "https://exemplo.test/redefinir.html";

let now: number;
let fake: FakeFirestore;
let sent: EmailMessage[];
let passwords: Map<string, string>;
let revoked: string[];

const clock = { now: () => now };
const logins: LoginAccounts = {
  uidForLogin: async (loginId) => (loginId === LOGIN_ID ? "ana" : loginId === CNPJ_LOGIN_ID ? "padaria" : null),
  setPassword: async (uid, password) => void passwords.set(uid, password),
  revokeSessions: async (uid) => void revoked.push(uid),
};
const mailer: EmailSender = { configured: true, send: async (m) => void sent.push(m) };

beforeEach(() => {
  now = NOW;
  fake = new FakeFirestore(() => now);
  sent = [];
  passwords = new Map();
  revoked = [];
  fake.store.set("users/ana", { name: "Ana Souza", role: "user" });
  fake.store.set("users/ana/private/recovery", { email: "ana.souza@gmail.com" });
  fake.store.set("users/padaria", { name: "Padaria", role: "company" });
  fake.store.set("users/padaria/private/recovery", { email: "contato@padaria.com.br", verifiedAt: NOW });
});

const store = () => new FirestoreRecoveryStore(fake.asFirestore());
const request = (sender = mailer, page: string | null = PAGE) => new RequestPasswordReset(logins, store(), sender, clock, page, () => undefined);
const confirm = () => new ConfirmPasswordReset(logins, store(), clock);
const manage = () => new ManageRecoveryEmail(store(), new FirestoreProfileRepository(fake.asFirestore()), clock);
const tokenFrom = (m: EmailMessage) => /#([A-Za-z0-9_.-]+)/.exec(m.text)![1]!;
const rejected = (reason: PasswordResetRejection) => (e: unknown) => e instanceof PasswordResetRejectedError && e.reason === reason;

describe("regras puras da recuperação de senha (issue #154)", () => {
  it("deriva do CPF o mesmo login interno que o app", () => {
    assert.equal(loginIdFromCpf(CPF), LOGIN_ID);
    assert.equal(loginIdFromCpf("52998224725"), LOGIN_ID);
    assert.throws(() => loginIdFromCpf("111.111.111-11"));
  });

  it("deriva do CNPJ o mesmo login interno que o app, em outro domínio (issue #181)", () => {
    assert.equal(loginIdFromDocument(CNPJ), CNPJ_LOGIN_ID);
    assert.equal(loginIdFromDocument("11222333000181"), CNPJ_LOGIN_ID);
    assert.equal(loginIdFromDocument(CPF), LOGIN_ID);
    assert.throws(() => loginIdFromDocument("11.222.333/0001-80"));
    assert.throws(() => loginIdFromCpf(CNPJ));
  });

  it("detecta o tipo do documento pela quantidade de dígitos", () => {
    assert.equal(documentKind(CPF), "cpf");
    assert.equal(documentKind(CNPJ), "cnpj");
    for (const bad of ["11.111.111/1111-11", "529.982.247-24", "123", "", 42, null, "1".repeat(40)]) assert.equal(documentKind(bad), null, String(bad));
  });

  it("mascara o e-mail sem mostrá-lo inteiro", () => {
    assert.equal(maskEmail("maria@gmail.com"), "m***@g***.com");
    assert.equal(maskEmail("x@empresa.com.br"), "x***@e***.com.br");
  });

  it("aceita só e-mail plausível, sem espaços, e guarda em minúsculas", () => {
    assert.equal(normalizeEmail("  Maria@Gmail.COM "), "maria@gmail.com");
    for (const bad of ["", "maria", "maria@", "maria@gmail", "ma ria@gmail.com", "a@b@c.com", 42, null, `${"a".repeat(250)}@g.com`]) {
      assert.equal(normalizeEmail(bad), null, String(bad));
    }
  });

  it("senha com as mesmas regras do app", () => {
    assert.equal(isAcceptablePassword("abc12345"), true);
    assert.equal(isAcceptablePassword("abc1234"), false);
    assert.equal(isAcceptablePassword("abcdefgh"), false);
    assert.equal(isAcceptablePassword("12345678"), false);
    assert.equal(isAcceptablePassword(`a1${"x".repeat(127)}`), false);
    assert.equal(isAcceptablePassword(undefined), false);
  });

  it("token com 32 bytes aleatórios; no banco fica só o resumo", () => {
    const a = newResetToken("ana");
    const b = newResetToken("ana");
    assert.notEqual(a.token, b.token);
    assert.deepEqual(parseResetToken(a.token)?.uid, "ana");
    assert.ok(!a.secretHash.includes(parseResetToken(a.token)!.secret));
    for (const bad of ["", "abc", `${a.token}x`, `!!.${a.token.split(".")[1]}`, 7, null]) assert.equal(parseResetToken(bad), null, String(bad));
  });

  it("página do link: variável própria ou domínio de produção da Vercel", () => {
    assert.equal(passwordResetPageUrl({ PASSWORD_RESET_URL: PAGE, VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" }), PAGE);
    assert.equal(passwordResetPageUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" }), "https://x.vercel.app/redefinir.html");
    assert.equal(passwordResetPageUrl({}), null);
  });
});

describe("Esqueceu a senha? (pedido)", () => {
  it("funciona também para estabelecimento que entrou com CNPJ (issue #181)", async () => {
    assert.equal(await request().execute(CNPJ), "sent");
    assert.equal(sent[0]?.to, "contato@padaria.com.br");
    assert.doesNotMatch(`${sent[0]!.text}${sent[0]!.html}`, /11222333000181|11\.222/);
  });
  it("com e-mail de recuperação, envia um link neutro, de uso único e 30 minutos", async () => {
    assert.equal(await request().execute(CPF), "sent");
    assert.equal(sent.length, 1);
    const [mail] = sent;
    assert.equal(mail!.to, "ana.souza@gmail.com");
    assert.equal(mail!.subject, "Redefinição de senha");
    assert.match(mail!.text, /Use este link para criar uma nova senha/);
    assert.ok(mail!.text.includes(`${PAGE}#`), "o token vai depois do #");
    const everything = `${mail!.subject}\n${mail!.text}\n${mail!.html}`;
    assert.doesNotMatch(everything, /Ponto|Hel[oô]|ajuda|apoio|viol[eê]ncia|mulher|alerta|acolhimento|52998224725|529\.982/i);
    const stored = fake.store.get("users/ana/private/passwordReset")!;
    assert.equal((stored.expiresAt as { toMillis(): number }).toMillis(), NOW + RESET_TOKEN_TTL_MS);
    assert.ok(!JSON.stringify(stored).includes(parseResetToken(tokenFrom(mail!))!.secret), "o segredo não fica no banco");
  });

  it("sem conta, sem e-mail cadastrado ou sem envio configurado, não envia nada", async () => {
    assert.equal(await request().execute("111.444.777-35"), "no_account");
    assert.equal(await request().execute("123"), "no_account");
    fake.store.delete("users/ana/private/recovery");
    assert.equal(await request().execute(CPF), "no_recovery_email");
    fake.store.set("users/ana/private/recovery", { email: "ana.souza@gmail.com" });
    assert.equal(await request(disabledEmailSender).execute(CPF), "not_configured");
    assert.equal(await request(mailer, null).execute(CPF), "not_configured");
    assert.equal(sent.length, 0);
    assert.equal(fake.store.has("users/ana/private/passwordReset"), false);
  });
});

describe("Página de redefinição (confirmação)", () => {
  it("troca a senha, encerra as outras sessões e o link não funciona de novo", async () => {
    await request().execute(CPF);
    const token = tokenFrom(sent[0]!);
    await confirm().execute(token, "novaSenha1");
    assert.equal(passwords.get("ana"), "novaSenha1");
    assert.deepEqual(revoked, ["ana"]);
    assert.equal(fake.store.has("users/ana/private/passwordReset"), false);
    await assert.rejects(confirm().execute(token, "outraSenha2"), rejected("invalid_link"));
    assert.equal(passwords.get("ana"), "novaSenha1");
  });

  it("link vencido (mais de 30 minutos) não vale", async () => {
    await request().execute(CPF);
    now = NOW + RESET_TOKEN_TTL_MS + 1;
    await assert.rejects(confirm().execute(tokenFrom(sent[0]!), "novaSenha1"), rejected("invalid_link"));
    assert.equal(passwords.size, 0);
  });

  it("só o link mais recente vale", async () => {
    await request().execute(CPF);
    await request().execute(CPF);
    await assert.rejects(confirm().execute(tokenFrom(sent[0]!), "novaSenha1"), rejected("invalid_link"));
    await confirm().execute(tokenFrom(sent[1]!), "novaSenha1");
    assert.equal(passwords.get("ana"), "novaSenha1");
  });

  it("segredo errado ou senha fraca não gastam o link válido", async () => {
    await request().execute(CPF);
    const token = tokenFrom(sent[0]!);
    const forged = `${token.split(".")[0]}.${"A".repeat(43)}`;
    await assert.rejects(confirm().execute(forged, "novaSenha1"), rejected("invalid_link"));
    await assert.rejects(confirm().execute(token, "fraca"), rejected("weak_password"));
    await assert.rejects(confirm().execute("lixo", "novaSenha1"), rejected("invalid_link"));
    await confirm().execute(token, "novaSenha1");
    assert.equal(passwords.get("ana"), "novaSenha1");
  });
});

describe("E-mail de recuperação em Minha conta", () => {
  it("cadastra e troca com login recente, guarda no servidor e devolve só mascarado", async () => {
    assert.deepEqual(await manage().set("ana", NOW - 60_000, " Nova@Outlook.com "), { email: "n***@o***.com" });
    assert.equal(fake.store.get("users/ana/private/recovery")?.email, "nova@outlook.com");
    assert.deepEqual(await manage().status("ana"), { email: "n***@o***.com" });
    assert.deepEqual(await manage().status("bia"), { email: null });
  });

  it("pede a senha de novo se o login não é recente (celular desbloqueado nas mãos de outra pessoa)", async () => {
    await assert.rejects(manage().set("ana", NOW - RECENT_LOGIN_MS - 1, "outro@gmail.com"), rejected("stale_login"));
    await assert.rejects(manage().remove("ana", 0), rejected("stale_login"));
    assert.equal(fake.store.get("users/ana/private/recovery")?.email, "ana.souza@gmail.com");
  });

  it("recusa e-mail inválido", async () => {
    await assert.rejects(manage().set("ana", NOW, "não é e-mail"), rejected("invalid_email"));
  });

  it("estabelecimento não troca nem remove sem o código: o e-mail novo só vale confirmado (issue #181)", async () => {
    await assert.rejects(manage().set("padaria", NOW, "golpe@gmail.com"), rejected("verification_required"));
    await assert.rejects(manage().remove("padaria", NOW), rejected("verification_required"));
    assert.equal(fake.store.get("users/padaria/private/recovery")?.email, "contato@padaria.com.br");
    assert.deepEqual(await manage().status("padaria"), { email: "c***@p***.com.br" });
  });

  it("remover apaga o e-mail e invalida um link já pedido", async () => {
    await request().execute(CPF);
    assert.deepEqual(await manage().remove("ana", NOW), { email: null });
    assert.equal(fake.store.has("users/ana/private/recovery"), false);
    await assert.rejects(confirm().execute(tokenFrom(sent[0]!), "novaSenha1"), rejected("invalid_link"));
  });
});

describe("adaptadores", () => {
  it("login inexistente no Firebase Auth vira null; outros erros sobem", async () => {
    const accounts = new FirebaseLoginAccounts({
      getUserByEmail: async (email: string) => {
        if (email === LOGIN_ID) return { uid: "ana" } as never;
        if (email === "erro@x.invalid") throw new Error("rede");
        throw Object.assign(new Error("não existe"), { code: "auth/user-not-found" });
      },
      updateUser: async () => ({}) as never,
      revokeRefreshTokens: async () => undefined,
    });
    assert.equal(await accounts.uidForLogin(LOGIN_ID), "ana");
    assert.equal(await accounts.uidForLogin("outro@x.invalid"), null);
    await assert.rejects(accounts.uidForLogin("erro@x.invalid"));
  });

  it("SMTP só liga com SMTP_URL; o remetente padrão é o não responda do projeto, com nome neutro", async () => {
    assert.equal(emailSenderFromEnv({}).configured, false);
    assert.equal(emailSenderFromEnv({ MAIL_FROM: "x@exemplo.test" }).configured, false);
    assert.equal(emailSenderFromEnv({ SMTP_URL: "smtps://u:p@smtp.exemplo.test" }).configured, true);
    assert.equal(DEFAULT_MAIL_FROM, '"Não responda" <naoresponda@pontohelo.com>');
    assert.equal(emailSenderFromEnv({ SMTP_URL: "smtps://u:p@smtp.exemplo.test", MAIL_FROM: "x@exemplo.test" }).configured, true);
    await assert.rejects(disabledEmailSender.send({ to: "a@b.co", subject: "", text: "", html: "" }));
    const mails: unknown[] = [];
    const smtp = new SmtpEmailSender({ sendMail: async (m) => void mails.push(m) }, '"Redefinição de senha" <x@exemplo.test>');
    await smtp.send({ to: "a@b.co", subject: "s", text: "t", html: "h" });
    assert.deepEqual(mails, [{ from: '"Redefinição de senha" <x@exemplo.test>', to: "a@b.co", subject: "s", text: "t", html: "h" }]);
  });
});
