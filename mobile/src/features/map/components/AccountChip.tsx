import { Pressable, StyleSheet, Text } from "react-native";
import { MIN_TOUCH, radius, spacing, usePalette } from "@/shared/ui/theme";

type Props = { signedIn: boolean; onPress: () => void };

const CHIP_HEIGHT = 44;
/** Completa a área de toque até o mínimo, já que o chip é mais baixo que os botões. */
const HIT_SLOP = (MIN_TOUCH - CHIP_HEIGHT) / 2;

export function AccountChip({ signedIn, onPress }: Props) {
  const palette = usePalette();
  const label = signedIn ? "Minha conta" : "Entrar";
  return (
    <Pressable
      testID="account-chip"
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={HIT_SLOP}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: palette.background, borderColor: palette.border }]}
    >
      <Text style={[styles.text, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: CHIP_HEIGHT, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, justifyContent: "center", margin: spacing.md },
  text: { fontSize: 16, fontWeight: "600" },
});
