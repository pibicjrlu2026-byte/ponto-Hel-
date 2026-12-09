import { createContext, useContext } from "react";
import type { AppMode } from "../domain/appMode";

export type AppModeState = {
  mode: AppMode | null;
  chooseMode: (mode: AppMode) => Promise<void>;
  resetMode: () => Promise<void>;
  /** Código principal trocado: volta à calculadora com a dica de entrar (issue #180). */
  lockForNewCode: () => void;
};

export const AppModeContext = createContext<AppModeState>({
  mode: null,
  chooseMode: async () => undefined,
  resetMode: async () => undefined,
  lockForNewCode: () => undefined,
});

/** Modo do aparelho (usuária ou estabelecimento), dado pela porta de entrada do app. */
export const useAppMode = (): AppModeState => useContext(AppModeContext);
