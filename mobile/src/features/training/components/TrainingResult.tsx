import { View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, SectionTitle } from "@/shared/ui/Screen";
import { spacing } from "@/shared/ui/theme";
import { modulesToReview } from "../domain/flow";
import { formatDayMonth } from "../domain/statusText";
import type { SubmitResult, TrainingProtocol } from "../domain/types";
import { TrainingBadge } from "./TrainingBadge";

type Props = { protocol: TrainingProtocol; result: SubmitResult; onRetry: () => void; onDone: () => void };

/** Resultado do envio. Nunca mostra quais respostas estavam certas, só os módulos para rever. */
export function TrainingResult({ protocol, result, onRetry, onDone }: Props) {
  if (result.passed) {
    const when = result.training ? ` · concluída em ${formatDayMonth(result.training.completedAt)}` : "";
    return (
      <View testID="training-result" style={{ gap: spacing.md }} accessibilityLiveRegion="polite">
        <SectionTitle>Formação concluída</SectionTitle>
        <TrainingBadge label={`Formação em dia · v${protocol.version}${when}`} />
        <Body>Seu ponto já pode aparecer no mapa depois da aprovação do cadastro.</Body>
        <ActionButton label="Voltar para Meu estabelecimento" variant="primary" onPress={onDone} />
      </View>
    );
  }
  const review = modulesToReview(protocol, result);
  return (
    <View testID="training-result" style={{ gap: spacing.md }} accessibilityLiveRegion="polite">
      <SectionTitle>Quase lá</SectionTitle>
      <Body>
        Você acertou {result.score}% das perguntas. Para concluir, é preciso pelo menos {result.threshold}%.
      </Body>
      {review.length ? <Body muted>Vale reler: {review.join(", ")}.</Body> : null}
      <ActionButton testID="training-retry" label="Tentar de novo" variant="primary" onPress={onRetry} />
      <ActionButton label="Fazer depois" onPress={onDone} />
    </View>
  );
}
