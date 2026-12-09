import type { PendingHelpStore } from "../data/pendingHelpStore";
import { freshestFix, isPendingExpired, leftTheQueue, newPendingHelp, type PendingHelp } from "../domain/pendingHelp";
import type { HelpRequest, HelpResult } from "./requestHelp";

/** O pedido não saiu e ficou guardado para reenvio (issue #75). */
export class HelpPendingError extends Error {
  constructor(readonly pending: PendingHelp) {
    super("alerta pendente");
  }
}

export type LatestPosition = { latitude: number; longitude: number; timestamp: number };

export type PendingHelpDeps = {
  store: Pick<PendingHelpStore, "get" | "load" | "save" | "clear">;
  requestHelp: (req: HelpRequest) => Promise<HelpResult>;
  newKey: () => string;
  now: () => number;
  /** Conta logada agora; null enquanto o login ainda está sendo restaurado. */
  currentUid: () => string | null;
  /** Nome para o envio direto aos contatos (vem do perfil guardado, não da fila). */
  senderName: (uid: string) => Promise<string | null>;
  /** Última posição do GPS, se houver. */
  latestPosition: () => LatestPosition | null;
  /** O pedido guardado saiu num reenvio. */
  onDelivered: (result: HelpResult, pending: PendingHelp) => void;
};

export type FlushOutcome = "none" | "busy" | "waiting" | "pending" | "delivered" | "expired" | "discarded";

/**
 * Fila de um pedido só. O pedido é guardado ANTES de tentar: se o app fechar
 * no meio, ele sai na próxima abertura. Reenvios usam a mesma chave, então o
 * servidor (createIfAbsent) e o Firestore (ID = chave_destinatário) não criam
 * um segundo alerta, nem se a gravação que o Firestore segurou na memória
 * chegar junto.
 */
export function createPendingHelp(deps: PendingHelpDeps) {
  let running: Promise<unknown> | null = null;

  async function attempt(p: PendingHelp, name: string, coords = p.coords, recordedAt = p.recordedAt): Promise<HelpResult | null> {
    try {
      const result = await deps.requestHelp({ uid: p.uid, name, coords, pointId: p.pointId, role: p.role, key: p.key, recordedAt });
      return leftTheQueue(result) ? result : null;
    } catch {
      return null;
    }
  }

  function exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = fn().finally(() => {
      if (running === run) running = null;
    });
    running = run;
    return run;
  }

  /** Primeiro envio. Se não sair, fica guardado e lança HelpPendingError. */
  async function send(req: Omit<HelpRequest, "key" | "recordedAt">): Promise<HelpResult> {
    if (running) await running.catch(() => undefined);
    return exclusive(async () => {
      const now = deps.now();
      const previous = deps.store.get() ?? (await deps.store.load());
      // Pedido anterior que ainda não saiu: a mesma chave, para não virar dois alertas.
      const key = previous && previous.uid === req.uid && !isPendingExpired(previous, now) ? previous.key : deps.newKey();
      const pending = newPendingHelp(req, key, now);
      await deps.store.save(pending);
      const result = await attempt(pending, req.name);
      if (!result) throw new HelpPendingError(pending);
      await deps.store.clear(key);
      return result;
    });
  }

  /** Reenvio (rede de volta, app em primeiro plano, "Tentar de novo"). */
  function flush(): Promise<FlushOutcome> {
    if (running) return Promise.resolve("busy");
    return exclusive(async (): Promise<FlushOutcome> => {
      const p = deps.store.get() ?? (await deps.store.load());
      if (!p) return "none";
      if (isPendingExpired(p, deps.now())) {
        await deps.store.clear(p.key);
        return "expired";
      }
      const uid = deps.currentUid();
      if (!uid) return "waiting";
      if (uid !== p.uid) {
        // Outra conta neste celular: o pedido não é dela e não fica guardado.
        await deps.store.clear(p.key);
        return "discarded";
      }
      const name = await deps.senderName(uid).catch(() => null);
      if (!name) return "waiting";
      const fix = freshestFix(p, deps.latestPosition());
      const result = await attempt(p, name, fix.coords, fix.recordedAt);
      if (!result) return "pending";
      await deps.store.clear(p.key);
      deps.onDelivered(result, p);
      return "delivered";
    });
  }

  /**
   * Ela cancelou antes de sair: some do aparelho. Espera um reenvio em curso
   * terminar e devolve o pedido, para quem chama encerrar o que tiver chegado.
   */
  async function discard(): Promise<PendingHelp | null> {
    const p = deps.store.get() ?? (await deps.store.load());
    if (running) await running.catch(() => undefined);
    await deps.store.clear();
    return p;
  }

  return { send, flush, discard };
}

export type PendingHelpQueue = ReturnType<typeof createPendingHelp>;
