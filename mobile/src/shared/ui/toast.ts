export type ToastTone = "success" | "error";
export type ToastMessage = { id: number; text: string; tone: ToastTone };

export const TOAST_MS = 3800;
let sequence = 0;
let current: ToastMessage | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

const publish = (next: ToastMessage | null) => {
  current = next;
  listeners.forEach((l) => l());
};

/** Um aviso por vez, lido pelo ToastHost: o novo troca o anterior. */
export const toastStore = {
  current: () => current,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  dismiss() {
    if (timer) clearTimeout(timer);
    timer = null;
    publish(null);
  },
};

/** Confirma que a ação terminou (salvou, publicou, copiou) sem parar quem está usando. */
export function showToast(text: string, tone: ToastTone = "success"): void {
  if (timer) clearTimeout(timer);
  publish({ id: ++sequence, text, tone });
  timer = setTimeout(toastStore.dismiss, TOAST_MS);
}
