import type { DocumentId } from "../domain/documentId";

const mockCreate = jest.fn();
const mockSignIn = jest.fn();
const mockGetDoc = jest.fn();
const mockApiRequest = jest.fn(async (..._args: unknown[]) => undefined);
jest.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: (...a: unknown[]) => mockCreate(...a),
  signInWithEmailAndPassword: (...a: unknown[]) => mockSignIn(...a),
  EmailAuthProvider: {},
  onAuthStateChanged: jest.fn(),
  reauthenticateWithCredential: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...path: string[]) => path.join("/"),
  getDoc: (...a: unknown[]) => mockGetDoc(...a),
}));
jest.mock("@/shared/firebase/client", () => ({ firebaseConfigured: true, getFirebase: () => ({ auth: {}, db: {} }) }));
jest.mock("@/shared/api/client", () => ({ apiRequest: (...a: unknown[]) => mockApiRequest(...a) }));

import { firebaseAccountRepository } from "../data/firebaseAccountRepository";

const doc = { kind: "cpf", digits: "52998224725", loginId: async () => "x@cpf.pontohelo.invalid" } as unknown as DocumentId;
const input = { name: "Ana", document: doc, password: "senhaboa123", role: "user" as const, consent: true };
const inUse = Object.assign(new Error("in use"), { code: "auth/email-already-in-use" });

beforeEach(() => jest.clearAllMocks());

describe("cadastro que parou no meio (rede caiu entre o login e o perfil)", () => {
  it("criar de novo com a mesma senha retoma e finaliza o cadastro pela API", async () => {
    mockCreate.mockRejectedValue(inUse);
    mockSignIn.mockResolvedValue({ user: { uid: "u1" } });
    mockGetDoc.mockResolvedValue({ exists: () => false });
    await firebaseAccountRepository.signUp(input);
    expect(mockApiRequest).toHaveBeenCalledWith("/api/me?action=register-account", expect.objectContaining({
      method: "POST",
      auth: true,
      body: expect.objectContaining({ name: "Ana", role: "user", document: "52998224725", consent: true }),
    }));
  });
  it("envia o código unificado sem classificar o tipo no cliente", async () => {
    mockCreate.mockResolvedValue({ user: { uid: "u3" } });
    await firebaseAccountRepository.signUp({ ...input, accessCode: "PH222222" });
    expect(mockApiRequest).toHaveBeenCalledWith("/api/me?action=register-account", expect.objectContaining({
      body: expect.objectContaining({ accessCode: "PH222222" }),
    }));
    const body = mockApiRequest.mock.calls[0]![1] as { body: Record<string, unknown> };
    expect(body.body).not.toHaveProperty("researcherCode");
    expect(body.body).not.toHaveProperty("adminInviteCode");
  });
  it("conta já completa: só entra, sem refazer o cadastro", async () => {
    mockCreate.mockRejectedValue(inUse);
    mockSignIn.mockResolvedValue({ user: { uid: "u1" } });
    mockGetDoc.mockResolvedValue({ exists: () => true });
    await firebaseAccountRepository.signUp(input);
    // Só guarda o documento do login, para a própria pessoa conferir.
    expect(mockApiRequest.mock.calls.map(([path]) => path)).toEqual(["/api/me?action=login-document"]);
  });
  it("outra senha: continua 'já existe uma conta'", async () => {
    mockCreate.mockRejectedValue(inUse);
    mockSignIn.mockRejectedValue(Object.assign(new Error("bad"), { code: "auth/invalid-credential" }));
    await expect(firebaseAccountRepository.signUp(input)).rejects.toMatchObject({ code: "auth/email-already-in-use" });
  });
  it("erro da API é explícito e deixa o login retomar o cadastro sem apagar a conta", async () => {
    mockCreate.mockResolvedValue({ user: { uid: "u2" } });
    mockApiRequest.mockRejectedValueOnce(new Error("offline"));
    await expect(firebaseAccountRepository.signUp(input)).rejects.toThrow("offline");
  });
});
