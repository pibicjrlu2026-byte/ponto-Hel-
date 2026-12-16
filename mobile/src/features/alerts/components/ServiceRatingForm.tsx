import { RatingStars } from "@/features/reviews/components/RatingStars";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { RATING_COMMENT_MAX } from "../domain/history";
import { useServiceRating } from "../hooks/useServiceRating";
import { QuickTags } from "./QuickTags";

type Props = {
  alertId: string;
  rate: (alertId: string, rating: number, comment: string) => Promise<void>;
  /** Respostas rápidas que entram no comentário com um toque. */
  suggestions?: string[];
  onSaved?: () => void;
};

/** Avaliar o atendimento do ponto (issue #185), com as mesmas estrelas da avaliação de ponto. */
export function ServiceRatingForm({ alertId, rate, suggestions = [], onSaved }: Props) {
  const f = useServiceRating(alertId, rate, onSaved);
  return (
    <>
      <RatingStars value={f.rating} onChange={f.setRating} testIDPrefix="service-star" />
      <QuickTags tags={suggestions} value={f.comment} onChange={f.setComment} />
      <Field label="Comentário (opcional)" value={f.comment} onChangeText={f.setComment} multiline maxLength={RATING_COMMENT_MAX} testID="service-comment" />
      <Body muted>O ponto não vê a sua avaliação.</Body>
      <ErrorText>{f.error}</ErrorText>
      <ActionButton
        testID="service-rate-save"
        label="Enviar avaliação"
        busy={f.save.isRunning}
        busyLabel="Enviando…"
        variant="primary"
        disabled={f.rating === null}
        onPress={() => void f.save.trigger()}
      />
    </>
  );
}
