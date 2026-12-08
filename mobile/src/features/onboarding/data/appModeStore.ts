import * as SecureStore from "expo-secure-store";
import type { AppMode } from "../domain/appMode";

export interface AppModeStore {
  get(): Promise<AppMode | null>;
  set(mode: AppMode): Promise<void>;
  clear(): Promise<void>;
}

const KEY = "app.mode";

/** Guardado no armazenamento seguro, junto com o código do disfarce. */
export const secureAppModeStore: AppModeStore = {
  async get() {
    const value = await SecureStore.getItemAsync(KEY);
    return value === "user" || value === "company" ? value : null;
  },
  set: (mode) => SecureStore.setItemAsync(KEY, mode),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
