import type { ActiveHelp } from "../domain/activeHelp";
import { alertIdFor, helpTargets } from "../domain/incomingAlert";
import type { SendResult } from "../domain/types";

export type CancelHelpDeps = {
  stopTracking: () => Promise<void>;
  cancelViaApi: (key: string) => Promise<{ closed: number }>;
  listContactUids: (uid: string) => Promise<string[]>;
  /** Encerra direto no Firestore (as regras deixam a remetente encerrar o próprio alerta). */
  cancelDirect: (alertIds: string[]) => Promise<SendResult>;
};

/** stopped: o celular parou de enviar a localização. closed: os alertas foram encerrados. */
export type CancelHelpResult = { stopped: true; closed: boolean };

/**
 * "Cancelar alerta / estou bem" (issue #146). Primeiro para o envio da
 * localização neste celular (vale mesmo sem internet); depois encerra os
 * alertas pela API e, se ela não responder, direto no Firestore.
 */
export function createCancelHelp(deps: CancelHelpDeps) {
  return async function cancelHelp(uid: string, help: Pick<ActiveHelp, "key" | "pointId">): Promise<CancelHelpResult> {
    await deps.stopTracking().catch(() => undefined);
    try {
      await deps.cancelViaApi(help.key);
      return { stopped: true, closed: true };
    } catch {
      const contacts = await deps.listContactUids(uid).catch(() => []);
      const ids = helpTargets(help.pointId, contacts).map((t) => alertIdFor(help.key, t));
      const r = await deps.cancelDirect(ids).catch(() => ({ sent: 0, failed: ids.length }));
      return { stopped: true, closed: r.sent > 0 };
    }
  };
}
