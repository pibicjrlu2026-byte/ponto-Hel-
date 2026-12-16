import { confirmDialog } from "@/shared/ui/confirm";

let pending = false;
/** O editor de protocolo avisa quando há mudança que ainda não foi salva. */
export const setUnsaved = (value: boolean) => {
  pending = value;
};

/** Antes de sair do editor: true se não há nada a perder ou se a pessoa aceitou descartar. */
export async function canLeave(): Promise<boolean> {
  if (!pending) return true;
  const leave = await confirmDialog({ title: "Sair sem salvar?", message: "O que você mudou neste protocolo será perdido.", confirmLabel: "Sair sem salvar", cancelLabel: "Continuar editando" });
  if (leave) pending = false;
  return leave;
}
