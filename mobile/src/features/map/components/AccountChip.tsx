import { Pressable, StyleSheet, Text } from "react-native";
import { elevation, MIN_TOUCH, radius, spacing, usePalette } from "@/shared/ui/theme";

type Props = { signedIn: boolean; onPress: () => void };

const CHIP_HEIGHT = 44;
/** Completa a área de toque até o mínimo, já que o chip é mais baixo que os botões. */
const HIT_SLOP = (MIN_TOUCH - CHIP_HEIGHT) / 2;

export function AccountChip({ signedIn, onPress }: Props) {
  return <MapChip testID="account-chip" label={signedIn ? "Minha conta" : "Entrar"} onPress={onPress} />;
}

type ChipProps = { label: string; onPress: () => void; testID?: string; accessibilityLabel?: string; accessibilityHint?: string };

/** Botão discreto flutuando sobre o mapa (conta, lista). */
export function MapChip({ label, onPress, testID, accessibilityLabel, accessibilityHint }: ChipProps) {
  const palette = usePalette();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      hitSlop={HIT_SLOP}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, { backgroundColor: palette.elevated, borderColor: palette.border, transform: [{ scale: pressed ? 0.96 : 1 }] }]}
    >
      <Text style={[styles.text, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: CHIP_HEIGHT, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, justifyContent: "center", margin: spacing.md, elevation: elevation.card, shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  text: { fontSize: 16, fontWeight: "600" },
});
