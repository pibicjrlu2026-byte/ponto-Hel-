import { Alert, Platform, type AlertButton, type AlertOptions } from "react-native";

/** Aviso aberto na web, onde o Alert do React Native não faz nada. */
export type AppAlertRequest = { id: number; title: string; message?: string; buttons: AlertButton[]; options?: AlertOptions };

let sequence = 0;
let queue: readonly AppAlertRequest[] = [];
/** Calculadora na tela: nenhum aviso pode aparecer por cima do disfarce. */
let covered = false;
const listeners = new Set<() => void>();

const publish = (next: readonly AppAlertRequest[]) => {
  queue = next;
  listeners.forEach((l) => l());
};

/** Fila lida pelo AppAlertHost: um aviso por vez, na ordem em que chegaram. */
export const appAlertStore = {
  current: (): AppAlertRequest | null => (covered ? null : (queue[0] ?? null)),
  /**
   * O disfarce entrou (true) ou saiu (false). Pergunta aberta conta como "cancelar";
   * aviso simples, inclusive o que chegar agora, espera ela voltar ao app.
   */
  cover(value: boolean) {
    if (covered === value) return;
    covered = value;
    const asking = value ? queue.filter((r) => r.options?.onDismiss) : [];
    publish(queue.filter((r) => !asking.includes(r)));
    asking.forEach((r) => r.options?.onDismiss?.());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** button null = fechou sem escolher (toque fora, Esc ou voltar). */
  close(id: number, button: AlertButton | null) {
    const request = queue.find((r) => r.id === id);
    if (!request) return;
    publish(queue.filter((r) => r.id !== id));
    if (button) button.onPress?.();
    else request.options?.onDismiss?.();
  },
};

/** Mesmo contrato do Alert.alert, mas funciona também no navegador. */
export function showAlert(...args: [title: string, message?: string, buttons?: AlertButton[], options?: AlertOptions]): void {
  if (Platform.OS !== "web") return Alert.alert(...args);
  const [title, message, buttons, options] = args;
  publish([...queue, { id: ++sequence, title, message, buttons: buttons?.length ? buttons : [{ text: "Entendi" }], options }]);
}
