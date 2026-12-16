import { Check } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH, fontSize, spacing, usePalette } from "./theme";

const BOX = 24;

type Props = { label: string; checked: boolean; onChange: (checked: boolean) => void; testID?: string };

/** Caixa de marcar com o texto ao lado; a linha inteira é a área de toque (issue #72). */
export function Checkbox({ label, checked, onChange, testID }: Props) {
  const palette = usePalette();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.row}
    >
      <View style={[styles.box, checked ? { backgroundColor: palette.primary, borderColor: palette.primary } : { borderColor: palette.controlOutline }]}>
        {checked ? <Check size={16} strokeWidth={3} color={palette.onPrimary} /> : null}
      </View>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  box: { width: BOX, height: BOX, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  label: { flex: 1, fontSize: fontSize.body },
});
