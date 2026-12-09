/**
 * Caixas do sistema (pedido de permissão) mandam o app para segundo plano em
 * alguns Android, como a Samsung. Sem esta trava o disfarce fechava o app no
 * meio do primeiro uso, logo depois de criar o código (issue #158).
 *
 * Enquanto uma caixa do sistema pedida pelo próprio app está aberta, e por um
 * instante depois dela, ir para segundo plano não tranca o disfarce.
 */
export const SYSTEM_DIALOG_GRACE_MS = 2_000;

export type SystemDialogTracker = {
  run<T>(dialog: () => Promise<T>): Promise<T>;
  isOpen(now?: number): boolean;
};

export function createSystemDialogTracker(clock: () => number = Date.now): SystemDialogTracker {
  let open = 0;
  let closedAt = Number.NEGATIVE_INFINITY;
  return {
    async run(dialog) {
      open += 1;
      try {
        return await dialog();
      } finally {
        open -= 1;
        closedAt = clock();
      }
    },
    isOpen(now = clock()) {
      return open > 0 || now - closedAt < SYSTEM_DIALOG_GRACE_MS;
    },
  };
}

/** Rastreador único do app: use em todo pedido de permissão do sistema. */
export const systemDialogs = createSystemDialogTracker();

/** Atalho: `withSystemDialog(() => Location.requestForegroundPermissionsAsync())`. */
export const withSystemDialog = <T>(dialog: () => Promise<T>): Promise<T> => systemDialogs.run(dialog);
