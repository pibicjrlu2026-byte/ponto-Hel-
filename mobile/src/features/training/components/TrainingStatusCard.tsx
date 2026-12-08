import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText } from "@/shared/ui/Screen";
import { statusCardText } from "../domain/statusText";
import { useTrainingView } from "../hooks/useTrainingView";
import { TrainingBadge } from "./TrainingBadge";

/** Situação da formação básica do ponto, em "Meu estabelecimento". Atualiza ao voltar da formação. */
export function TrainingStatusCard() {
  const router = useRouter();
  const { state, reload } = useTrainingView();
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  if (state.status === "loading") return null;
  if (state.status === "error") {
    return (
      <Card>
        <ErrorText>{state.message}</ErrorText>
        <ActionButton label="Tentar de novo" onPress={() => void reload()} />
      </Card>
    );
  }
  const { protocol, status } = state.view;
  if (!status) return null;
  if (!protocol) {
    return (
      <Card>
        <Body muted>A formação básica ainda não foi publicada pela equipe.</Body>
      </Card>
    );
  }

  const text = statusCardText(status);
  return (
    <Card highlighted={text.tone !== "ok"}>
      {text.tone === "ok" ? <TrainingBadge label={text.title} /> : <Body>{text.title}</Body>}
      <ActionButton testID="training-open" label={text.action} variant={text.tone === "ok" ? "secondary" : "primary"} onPress={() => router.push("/formacao")} />
    </Card>
  );
}
