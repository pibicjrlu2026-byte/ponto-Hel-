import { createLockService } from "../domain/lockService";
import { sensitiveAccess } from "../domain/sensitiveAccess";
import { secureDisguiseCodeStore } from "./disguiseCodeStore";

/** Regras do disfarce com o armazenamento seguro do aparelho e a janela de confirmação em memória. */
export const defaultLockService = createLockService(secureDisguiseCodeStore, sensitiveAccess);
