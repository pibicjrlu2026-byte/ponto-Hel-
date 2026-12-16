import { showAlert } from "./appAlert";

type ConfirmOptions = { title: string; message: string; confirmLabel: string; cancelLabel?: string };

/** Diálogo de confirmação do sistema como Promise; fechar o diálogo conta como cancelar. */
export function confirmDialog({ title, message, confirmLabel, cancelLabel = "Cancelar" }: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    showAlert(
      title,
      message,
      [
        { text: cancelLabel, style: "cancel", onPress: () => resolve(false) },
        { text: confirmLabel, style: "destructive", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
