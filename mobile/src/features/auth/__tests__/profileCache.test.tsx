import { act } from "react";
import { createRoot } from "test-renderer";
import type { AccountRepository } from "../data/AccountRepository";
import { createProfileCache, type TextStorage } from "../data/profileCache";
import type { Profile } from "../domain/types";
import { AuthProvider, useAuth } from "../hooks/AuthProvider";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock("../data/firebaseAccountRepository", () => ({ firebaseAccountRepository: { available: false } }));

function memoryStorage(): TextStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: async (k) => data.get(k) ?? null,
    setItemAsync: async (k, v) => void data.set(k, v),
    deleteItemAsync: async (k) => void data.delete(k),
  };
}

const ANA: Profile = { name: "Ana", role: "user" };

function fakeAccount(loadProfile: () => Promise<Profile | null>): AccountRepository {
  return {
    available: true,
    signUp: jest.fn(),
    updateName: jest.fn(),
    changePassword: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
    deleteAccount: jest.fn(),
    clearHistory: jest.fn(),
    recoveryEmail: jest.fn(),
    setRecoveryEmail: jest.fn(),
    confirmPassword: jest.fn(),
    requestPasswordReset: jest.fn(),
    currentUser: () => ({ uid: "ana" }),
    onUserChanged: (listener) => {
      void Promise.resolve().then(() => listener({ uid: "ana" }));
      return () => undefined;
    },
    loadProfile: jest.fn(loadProfile),
    isAdmin: async () => false,
  };
}

type Seen = ReturnType<typeof useAuth>;

function Probe({ seen }: { seen: Seen[] }) {
  seen.push(useAuth());
  return null;
}

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe("cache do perfil (issue #156)", () => {
  it("guarda, devolve só para a mesma conta e some ao limpar", async () => {
    const storage = memoryStorage();
    const cache = createProfileCache(storage);
    expect(cache.peek("ana")).toBeNull();
    await cache.save("ana", ANA);
    expect(cache.peek("ana")).toEqual(ANA);
    expect(cache.peek("bia")).toBeNull();
    // App reaberto: a memória começa vazia e o perfil vem do armazenamento seguro.
    const reopened = createProfileCache(storage);
    expect(reopened.peek("ana")).toBeNull();
    await expect(reopened.load("ana")).resolves.toEqual(ANA);
    await reopened.clear();
    expect(storage.data.size).toBe(0);
    storage.data.set("ponto-helo.profile", "{quebrado");
    await expect(createProfileCache(storage).load("ana")).resolves.toBeNull();
  });

  it("ao voltar do disfarce o perfil (e o botão de alerta) já está lá, antes de o servidor responder", async () => {
    const cache = createProfileCache(memoryStorage());
    const first: Seen[] = [];
    const root1 = createRoot();
    await act(async () => root1.render(<AuthProvider account={fakeAccount(async () => ANA)} profileCache={cache}><Probe seen={first} /></AuthProvider>));
    await flush();
    expect(first.at(-1)?.profile).toEqual(ANA);
    act(() => root1.unmount());

    // Disfarce desbloqueado: o provedor remonta e o servidor demora a responder.
    const second: Seen[] = [];
    const root2 = createRoot();
    let answer: (p: Profile | null) => void = () => undefined;
    const slow = fakeAccount(() => new Promise((r) => (answer = r)));
    await act(async () => root2.render(<AuthProvider account={slow} profileCache={cache}><Probe seen={second} /></AuthProvider>));
    expect(second[0]?.profile).toEqual(ANA);
    expect(second[0]?.verified).toBe(true);
    await flush();
    expect(second.at(-1)?.profileLoading).toBe(true);
    const ensured = second.at(-1)!.ensureProfile();
    await act(async () => answer({ name: "Ana Maria", role: "user" }));
    await flush();
    await expect(ensured).resolves.toEqual(ANA);
    expect(second.at(-1)?.profile).toEqual({ name: "Ana Maria", role: "user" });
    expect(second.at(-1)?.profileLoading).toBe(false);
    act(() => root2.unmount());
  });

  it("sem perfil guardado, ensureProfile espera o servidor", async () => {
    const cache = createProfileCache(memoryStorage());
    const seen: Seen[] = [];
    let answer: (p: Profile | null) => void = () => undefined;
    const root = createRoot();
    await act(async () => root.render(<AuthProvider account={fakeAccount(() => new Promise((r) => (answer = r)))} profileCache={cache}><Probe seen={seen} /></AuthProvider>));
    await flush();
    expect(seen.at(-1)?.profile).toBeNull();
    expect(seen.at(-1)?.profileLoading).toBe(true);
    const ensured = seen.at(-1)!.ensureProfile();
    await act(async () => answer(ANA));
    await expect(ensured).resolves.toEqual(ANA);
    act(() => root.unmount());
  });
});
