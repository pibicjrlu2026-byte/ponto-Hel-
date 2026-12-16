const mockStore = new Map<string, string>();
const mockCall = jest.fn(async (_path: string, _options: { body?: { id: string } }) => ({ active: true }));
let mockUid = "ana";
let mockNext = 0;
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
jest.mock("@/shared/crypto", () => ({ randomId: () => `sessao-000${++mockNext}` }));
jest.mock("@/shared/api/client", () => ({ apiRequest: (path: string, options: { body?: { id: string } }) => mockCall(path, options) }));
jest.mock("@/features/auth/data/firebaseAccountRepository", () => ({ firebaseAccountRepository: { currentUser: () => ({ uid: mockUid }) } }));

import { sessionsRepository } from "../data/sessionsRepository";

const lastId = () => mockCall.mock.calls.at(-1)![1].body!.id;

it("outra conta no mesmo aparelho recebe outra sessão; a mesma conta mantém a dela", async () => {
  await sessionsRepository.touch();
  const ana = lastId();
  await sessionsRepository.touch();
  expect(lastId()).toBe(ana);
  mockUid = "bia";
  await sessionsRepository.touch();
  expect(lastId()).not.toBe(ana);
});
