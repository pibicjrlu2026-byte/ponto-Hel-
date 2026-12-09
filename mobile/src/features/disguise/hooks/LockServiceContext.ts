import { createContext, useContext } from "react";
import { defaultLockService } from "../data/defaultLockService";
import type { LockService } from "../domain/lockService";

/**
 * Serviço de trancar/destrancar injetado nas telas do disfarce (issue #180).
 * Nenhum componente importa o armazenamento direto; os testes trocam pelo Provider.
 */
export const LockServiceContext = createContext<LockService>(defaultLockService);

export const useLockService = (): LockService => useContext(LockServiceContext);
