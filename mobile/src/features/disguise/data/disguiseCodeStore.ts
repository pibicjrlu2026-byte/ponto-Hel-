import * as SecureStore from "expo-secure-store";
import { randomId, sha256Hex } from "@/shared/crypto";
import { createDisguiseCodeStore, type DisguiseCodeStore } from "./codeVault";

export { safeCheck, SameCodeError, type CodeCheck, type DisguiseCodeStore } from "./codeVault";

const secureKeyValue = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};

/** Códigos do disfarce no armazenamento seguro do aparelho. */
export const secureDisguiseCodeStore: DisguiseCodeStore = createDisguiseCodeStore(secureKeyValue, { digest: sha256Hex, newSalt: randomId });
