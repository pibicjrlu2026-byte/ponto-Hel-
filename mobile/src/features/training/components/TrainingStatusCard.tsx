import { useRouter } from "expo-router";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText } from "@/shared/ui/Screen";
import type { useTrainingStatus } from "../hooks/useTrainingStatus";
import { TrainingBadge } from "./TrainingBadge";

type Props = ReturnType<typeof useTrainingStatus>;

/** Situação da formação no início do ponto, com "Fazer/Rever a formação" a um toque (issue #150). */
export function TrainingStatusCard({ state, card, reload }: Props) {
  const router = useRouter();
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
  if (!protocol || !card) {
    return (
      <Card>
        <Body muted>A formação ainda não foi publicada.</Body>
      </Card>
    );
  }

  return (
    <Card highlighted={card.tone !== "ok"}>
      {card.tone === "ok" ? <TrainingBadge label={card.title} /> : <Body>{card.title}</Body>}
      {card.detail && status.role === "staff" ? <Body muted>{card.detail}</Body> : null}
      <ActionButton
        testID="training-open"
        label={card.action}
        variant={card.tone === "ok" ? "secondary" : "primary"}
        onPress={() => router.push("/formacao")}
      />
    </Card>
  );
}
