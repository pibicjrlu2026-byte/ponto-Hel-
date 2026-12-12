import { Pressable, StyleSheet, Text, View } from "react-native";
import { RatingStars } from "@/features/reviews/components/RatingStars";
import { noSelect } from "@/shared/ui/noSelect";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { RATING_COMMENT_MAX, toggleTag } from "../domain/history";
import { useServiceRating } from "../hooks/useServiceRating";

type Props = {
  alertId: string;
  rate: (alertId: string, rating: number, comment: string) => Promise<void>;
  /** Respostas rápidas que entram no comentário com um toque. */
  suggestions?: string[];
  onSaved?: () => void;
};

/** Avaliar o atendimento do ponto (issue #185), com as mesmas estrelas da avaliação de ponto. */
export function ServiceRatingForm({ alertId, rate, suggestions = [], onSaved }: Props) {
  const p = usePalette();
  const f = useServiceRating(alertId, rate, onSaved);
  return (
    <>
      <RatingStars value={f.rating} onChange={f.setRating} testIDPrefix="service-star" />
      {suggestions.length ? (
        <View style={styles.chips}>
          {suggestions.map((tag) => {
            const on = f.comment.includes(tag);
            return (
              <Pressable
                key={tag}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => f.setComment(toggleTag(f.comment, tag))}
                style={[styles.chip, noSelect, { backgroundColor: on ? p.primary : p.primarySurface }]}
              >
                <Text selectable={false} style={[styles.chipText, { color: on ? p.onPrimary : p.text }]}>{tag}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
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

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 8 },
  chipText: { fontSize: 14, fontWeight: "600" },
});
