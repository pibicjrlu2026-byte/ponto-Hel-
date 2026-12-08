import { ActionButton } from "@/shared/ui/ActionButton";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { COMMENT_MAX_LENGTH, RATINGS } from "../domain/review";
import { usePointReview } from "../hooks/usePointReview";

const RATING_OPTIONS = RATINGS.map((value) => ({ value, label: String(value) }));

export function ReviewForm({ pointId, onFinish }: { pointId: string | undefined; onFinish: () => void }) {
  const r = usePointReview(pointId);
  if (!r.signedIn) return <Body>Entre na sua conta para avaliar.</Body>;

  return (
    <>
      <Body muted>Sua avaliação ajuda a equipe a acompanhar os pontos. Ela não aparece para outras pessoas.</Body>
      <Body>Nota de 1 a 5</Body>
      <OptionGroup options={RATING_OPTIONS} value={r.rating} onChange={r.setRating} />
      <Field label="Comentário (opcional)" value={r.comment} onChangeText={r.setComment} multiline maxLength={COMMENT_MAX_LENGTH} />
      <ErrorText>{r.error}</ErrorText>
      {r.saved ? <Body>Avaliação salva. Obrigada!</Body> : null}
      <ActionButton label="Salvar avaliação" busy={r.save.isRunning} busyLabel="Salvando…" variant="primary" onPress={() => void r.save.trigger()} />
      {r.saved ? <ActionButton label="Voltar ao mapa" onPress={onFinish} /> : null}
    </>
  );
}
