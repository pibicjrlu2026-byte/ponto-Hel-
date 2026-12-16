import { ApiError } from "@/shared/api/client";
import { showToast } from "@/shared/ui/toast";
import { registryRemoved } from "./registryEvents";

const MISSING_CODES: readonly (string | undefined)[] = ["POINT_NOT_FOUND_IN_DATABASE", "EXTERNAL_GEOGRAPHIC_POINT"];

/**
 * O servidor disse que não há ponto para editar: avisa, tira o item da lista e
 * fecha a folha. Devolve false quando o erro é outro, para a tela tratar.
 */
export function leaveMissingPoint(error: unknown, id: string, close: () => void): boolean {
  if (!(error instanceof ApiError) || !MISSING_CODES.includes(error.code)) return false;
  registryRemoved(id);
  showToast(error.message);
  close();
  return true;
}
