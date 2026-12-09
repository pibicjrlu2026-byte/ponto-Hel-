import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";

/**
 * Voltar do Android tratado pela tela (issue #152). `onBack` devolve true quando
 * cuidou do toque (ex.: voltou um passo ou pediu confirmação); false deixa o
 * comportamento padrão (voltar a tela ou sair do app).
 */
export function useAndroidBack(onBack: () => boolean, enabled = true) {
  const handler = useRef(onBack);
  handler.current = onBack;
  useEffect(() => {
    if (!enabled) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => handler.current());
    return () => sub.remove();
  }, [enabled]);
}
