import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH, spacing, usePalette } from "@/shared/ui/theme";
import { RATINGS, type Rating } from "../domain/review";

export const RATING_WORDS: Record<Rating, string> = { 1: "Ruim", 2: "Regular", 3: "Bom", 4: "Muito bom", 5: "Excelente" };

type Props = { value: Rating | null; onChange: (r: Rating) => void; testIDPrefix?: string };

/** Estrelas grandes de 1 a 5 (cada uma é uma opção de rádio). Usadas nas avaliações de ponto e de atendimento. */
export function RatingStars({ value, onChange, testIDPrefix = "review-star" }: Props) {
  const p = usePalette();
  return (
    <View style={styles.starsBlock}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Nota de 1 a 5" style={styles.stars}>
        {RATINGS.map((r) => {
          const on = value !== null && r <= value;
          return (
            <Pressable
              key={r}
              testID={`${testIDPrefix}-${r}`}
              accessibilityRole="radio"
              accessibilityLabel={`${r} de 5, ${RATING_WORDS[r]}`}
              accessibilityState={{ checked: value === r }}
              hitSlop={4}
              onPress={() => onChange(r)}
              style={({ pressed }) => [styles.star, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.starText, { color: on ? p.primary : p.controlOutline }]}>★</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.word, { color: value ? p.primary : p.muted }]}>{value ? RATING_WORDS[value] : "Toque nas estrelas"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  starsBlock: { alignItems: "center", gap: spacing.xs, paddingVertical: spacing.sm },
  stars: { flexDirection: "row", gap: spacing.xs },
  star: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center" },
  starText: { fontSize: 44, lineHeight: 52 },
  word: { fontSize: 17, fontWeight: "700" },
});
