import type { DocumentId } from "../domain/documentId";

const mockCreate = jest.fn();
const mockSignIn = jest.fn();
const mockDelete = jest.fn(async () => undefined);
const mockSetDoc = jest.fn(async (..._args: unknown[]) => undefined);
const mockGetDoc = jest.fn();
jest.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: (...a: unknown[]) => mockCreate(...a),
  signInWithEmailAndPassword: (...a: unknown[]) => mockSignIn(...a),
  deleteUser: () => mockDelete(),
  EmailAuthProvider: {},
  onAuthStateChanged: jest.fn(),
  reauthenticateWithCredential: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...path: string[]) => path.join("/"),
  getDoc: (...a: unknown[]) => mockGetDoc(...a),
  setDoc: (...a: unknown[]) => mockSetDoc(...a),
  serverTimestamp: () => "ts",
}));
jest.mock("@/shared/firebase/client", () => ({ firebaseConfigured: true, getFirebase: () => ({ auth: {}, db: {} }) }));
jest.mock("@/shared/api/client", () => ({ apiRequest: jest.fn() }));

import { firebaseAccountRepository } from "../data/firebaseAccountRepository";

const doc = { kind: "cpf", digits: "52998224725", loginId: async () => "x@cpf.pontohelo.invalid" } as unknown as DocumentId;
const input = { name: "Ana", document: doc, password: "senhaboa123", role: "user" as const };
const inUse = Object.assign(new Error("in use"), { code: "auth/email-already-in-use" });

beforeEach(() => jest.clearAllMocks());

describe("cadastro que parou no meio (rede caiu entre o login e o perfil)", () => {
  it("criar de novo com a mesma senha retoma e grava o perfil", async () => {
    mockCreate.mockRejectedValue(inUse);
    mockSignIn.mockResolvedValue({ user: { uid: "u1" } });
    mockGetDoc.mockResolvedValue({ exists: () => false });
    await firebaseAccountRepository.signUp(input);
    expect(mockSetDoc).toHaveBeenCalledWith("users/u1", expect.objectContaining({ name: "Ana", role: "user" }));
  });
  it("conta já completa: só entra, sem regravar o perfil", async () => {
    mockCreate.mockRejectedValue(inUse);
    mockSignIn.mockResolvedValue({ user: { uid: "u1" } });
    mockGetDoc.mockResolvedValue({ exists: () => true });
    await firebaseAccountRepository.signUp(input);
    expect(mockSetDoc).not.toHaveBeenCalled();
  });
  it("outra senha: continua 'já existe uma conta'", async () => {
    mockCreate.mockRejectedValue(inUse);
    mockSignIn.mockRejectedValue(Object.assign(new Error("bad"), { code: "auth/invalid-credential" }));
    await expect(firebaseAccountRepository.signUp(input)).rejects.toMatchObject({ code: "auth/email-already-in-use" });
  });
  it("perfil não grava: apaga o login para não deixar conta sem perfil", async () => {
    mockCreate.mockResolvedValue({ user: { uid: "u2" } });
    mockSetDoc.mockRejectedValueOnce(new Error("offline"));
    await expect(firebaseAccountRepository.signUp(input)).rejects.toThrow("offline");
    expect(mockDelete).toHaveBeenCalled();
  });
});
