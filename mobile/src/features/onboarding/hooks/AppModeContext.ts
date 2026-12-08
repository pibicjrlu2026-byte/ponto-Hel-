import { createContext, useContext } from "react";
import type { AppMode } from "../domain/appMode";

export type AppModeState = {
  mode: AppMode | null;
  chooseMode: (mode: AppMode) => Promise<void>;
  resetMode: () => Promise<void>;
};

export const AppModeContext = createContext<AppModeState>({
  mode: null,
  chooseMode: async () => undefined,
  resetMode: async () => undefined,
});

/** Modo do aparelho (usuária ou estabelecimento), dado pela porta de entrada do app. */
export const useAppMode = (): AppModeState => useContext(AppModeContext);
