import { useRouter } from "expo-router";
import { ActionButton } from "@/shared/ui/ActionButton";

/** Atalho de um toque para o cartão "Como atender" (do alerta recebido, do início do ponto e da equipe). */
export function HowToHelpLink() {
  const router = useRouter();
  return (
    <ActionButton
      testID="how-to-help"
      label="Como atender (passo a passo, 190 e 180)"
      accessibilityHint="Abre o resumo do protocolo com os botões de ligação"
      onPress={() => router.push("/como-atender")}
    />
  );
}
