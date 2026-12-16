import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { COMMENT_MAX_LENGTH } from "../domain/review";
import { usePointReview } from "../hooks/usePointReview";
import { RatingStars } from "./RatingStars";

function Thanks({ onFinish }: { onFinish: () => void }) {
  const p = usePalette();
  return (
    <View testID="review-saved" accessibilityLiveRegion="polite" style={[styles.thanks, { backgroundColor: p.successSurface, borderColor: p.successBorder }]}>
      <View style={[styles.check, { backgroundColor: p.success }]}>
        <Text style={[styles.checkText, { color: p.onSuccess }]}>✓</Text>
      </View>
      <Text style={[styles.thanksTitle, { color: p.text }]}>Obrigada!</Text>
      <Text style={[styles.thanksText, { color: p.text }]}>Sua avaliação ajuda a cuidar da rede.</Text>
      <View style={styles.full}>
        <ActionButton testID="review-back" label="Voltar ao mapa" variant="primary" onPress={onFinish} />
      </View>
    </View>
  );
}

export function ReviewForm({ pointId, onFinish }: { pointId: string | undefined; onFinish: () => void }) {
  const r = usePointReview(pointId);
  if (!r.signedIn) return <Body>Entre na sua conta para avaliar.</Body>;
  if (r.saved) return <Thanks onFinish={onFinish} />;

  return (
    <>
      <RatingStars value={r.rating} onChange={r.setRating} />
      <Field label="Comentário (opcional)" value={r.comment} onChangeText={r.setComment} multiline maxLength={COMMENT_MAX_LENGTH} testID="review-comment" />
      <Body muted>Só a equipe vê.</Body>
      <ErrorText>{r.error}</ErrorText>
      <ActionButton
        testID="review-save"
        label="Enviar avaliação"
        busy={r.save.isRunning}
        busyLabel="Enviando…"
        variant="primary"
        disabled={r.rating === null}
        onPress={() => void r.save.trigger()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  thanks: { alignItems: "center", gap: spacing.sm, borderWidth: 1, borderRadius: radius.xl, padding: spacing.lg },
  check: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  checkText: { fontSize: 34, fontWeight: "800" },
  thanksTitle: { fontSize: 26, fontWeight: "800" },
  thanksText: { fontSize: 17, textAlign: "center" },
  full: { alignSelf: "stretch", marginTop: spacing.sm },
});
