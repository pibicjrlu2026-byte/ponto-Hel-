import { Pressable, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { MIN_TOUCH, radius, spacing, usePalette } from "@/shared/ui/theme";
import { COMMENT_MAX_LENGTH, RATINGS, type Rating } from "../domain/review";
import { usePointReview } from "../hooks/usePointReview";

const RATING_WORDS: Record<Rating, string> = { 1: "Ruim", 2: "Regular", 3: "Bom", 4: "Muito bom", 5: "Excelente" };

/** Estrelas grandes de 1 a 5 (cada uma é uma opção de rádio). */
function Stars({ value, onChange }: { value: Rating | null; onChange: (r: Rating) => void }) {
  const p = usePalette();
  return (
    <View style={styles.starsBlock}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Nota de 1 a 5" style={styles.stars}>
        {RATINGS.map((r) => {
          const on = value !== null && r <= value;
          return (
            <Pressable
              key={r}
              testID={`review-star-${r}`}
              accessibilityRole="radio"
              accessibilityLabel={`${r} de 5, ${RATING_WORDS[r]}`}
              accessibilityState={{ checked: value === r }}
              hitSlop={4}
              onPress={() => onChange(r)}
              style={({ pressed }) => [styles.star, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.starText, { color: on ? p.primary : p.border }]}>★</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.word, { color: value ? p.primary : p.muted }]}>{value ? RATING_WORDS[value] : "Toque nas estrelas"}</Text>
    </View>
  );
}

function Thanks({ onFinish }: { onFinish: () => void }) {
  const p = usePalette();
  return (
    <View testID="review-saved" accessibilityLiveRegion="polite" style={[styles.thanks, { backgroundColor: p.successSurface, borderColor: p.success }]}>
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
      <Stars value={r.rating} onChange={r.setRating} />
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
  starsBlock: { alignItems: "center", gap: spacing.xs, paddingVertical: spacing.sm },
  stars: { flexDirection: "row", gap: spacing.xs },
  star: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center" },
  starText: { fontSize: 44, lineHeight: 52 },
  word: { fontSize: 17, fontWeight: "700" },
  thanks: { alignItems: "center", gap: spacing.sm, borderWidth: 1, borderRadius: radius.xl, padding: spacing.lg },
  check: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  checkText: { fontSize: 34, fontWeight: "800" },
  thanksTitle: { fontSize: 26, fontWeight: "800" },
  thanksText: { fontSize: 17, textAlign: "center" },
  full: { alignSelf: "stretch", marginTop: spacing.sm },
});
