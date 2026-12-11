import { useEffect } from "react";

/** No app instalado (Android/iOS nativo) não há o que instalar: segue direto. */
export function InstallHint({ onDone }: { onDone?: () => void }) {
  useEffect(() => onDone?.(), [onDone]);
  return null;
}
