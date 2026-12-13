import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loginIdFromDocument } from "../../../src/modules/authentication/documentId.js";
import { RegisterAccount, RegistrationRejectedError, type RegistrationRequest } from "../../../src/modules/accountRegistration/registerAccount.js";
import type { AccountRegistrationStore, NewAccount } from "../../../src/modules/accountRegistration/ports.js";

const CPF = "52998224725";
const CNPJ = "11222333000181";

function setup() {
  const saved: NewAccount[] = [];
  const store: AccountRegistrationStore = { register: async (account) => void saved.push(account) };
  return { saved, use: new RegisterAccount(store, { now: () => 1234 }) };
}

const input = (over: Partial<RegistrationRequest> = {}): RegistrationRequest => ({
  name: "Ana",
  role: "user",
  document: CPF,
  consent: true,
  ...over,
});

const rejects = (promise: Promise<unknown>, reason: string) =>
  assert.rejects(promise, (error) => error instanceof RegistrationRejectedError && error.reason === reason);

describe("registro de conta no servidor", () => {
  it("valida o CPF contra a identidade autenticada e cria conta pessoal", async () => {
    const t = setup();
    assert.deepEqual(await t.use.execute("uid-1", loginIdFromDocument(CPF), input()), { registered: true });
    assert.deepEqual(t.saved[0], {
      uid: "uid-1",
      name: "Ana",
      role: "user",
      document: CPF,
      documentKind: "cpf",
      accessCode: null,
      at: 1234,
    });
  });

  it("permite CNPJ para empresa e CPF para empresa, mas só CPF para usuária", async () => {
    const t = setup();
    await t.use.execute("company-1", loginIdFromDocument(CNPJ), input({ role: "company", document: CNPJ }));
    await t.use.execute("company-2", loginIdFromDocument(CPF), input({ role: "company" }));
    await rejects(t.use.execute("user-1", loginIdFromDocument(CNPJ), input({ document: CNPJ })), "role_document_mismatch");
  });

  it("recusa CPF excepcional inválido no cadastro, identidade incompatível e campos não autorizados", async () => {
    const t = setup();
    await rejects(t.use.execute("uid-1", "1111111111111111111111111111111111111111@cpf.pontohelo.invalid", input({ document: "11111111111" })), "invalid_document");
    await rejects(t.use.execute("uid-1", loginIdFromDocument(CPF), input({ document: "52998224724" })), "invalid_document");
    await rejects(t.use.execute("uid-1", loginIdFromDocument(CNPJ), input()), "identity_mismatch");
    await rejects(t.use.execute("uid-1", loginIdFromDocument(CPF), input({ disguise: true })), "invalid_payload");
    await rejects(t.use.execute("uid-1", loginIdFromDocument(CPF), input({ consent: false })), "consent_required");
  });

  it("classifica automaticamente o campo unificado e mantém compatibilidade com clientes antigos", async () => {
    const t = setup();
    await t.use.execute("uid-1", loginIdFromDocument(CPF), input({ accessCode: "PH-TEST-1234" }));
    assert.deepEqual(t.saved[0]!.accessCode, { kind: "researcher", code: "PH-TEST-1234" });
    await t.use.execute("uid-2", loginIdFromDocument(CPF), input({ accessCode: "AD-1234567890ABCDEF" }));
    assert.deepEqual(t.saved[1]!.accessCode, { kind: "admin", code: "AD-1234567890ABCDEF" });
    await t.use.execute("uid-3", loginIdFromDocument(CPF), input({ researcherCode: "PH-OLD-CODE" }));
    assert.deepEqual(t.saved[2]!.accessCode, { kind: "researcher", code: "PH-OLD-CODE" });
    await t.use.execute("uid-4", loginIdFromDocument(CPF), input({ adminInviteCode: "AD-OLD-CODE" }));
    assert.deepEqual(t.saved[3]!.accessCode, { kind: "admin", code: "AD-OLD-CODE" });
    await rejects(t.use.execute("uid-5", loginIdFromDocument(CPF), input({ accessCode: "XX-INVALID" })), "invalid_access_code");
    await rejects(
      t.use.execute("company-1", loginIdFromDocument(CNPJ), input({ role: "company", document: CNPJ, accessCode: "PH-TEST-1234" })),
      "invalid_access_code",
    );
    await rejects(
      t.use.execute("uid-6", loginIdFromDocument(CPF), input({ accessCode: "PH-TEST-1234", researcherCode: "PH-OLD-CODE" })),
      "invalid_payload",
    );
    await rejects(
      t.use.execute("uid-7", loginIdFromDocument(CPF), input({ researcherCode: "PH-TEST-1234", adminInviteCode: "AD-1234567890ABCDEF" })),
      "invalid_admin_invite",
    );
  });
});
