import { Pressable, StyleSheet, Text } from "react-native";
import { calculatorPalette as c, MIN_TOUCH } from "@/shared/ui/theme";

type Props = { label: string; onPress: () => void; highlighted?: boolean; disabled?: boolean; testID?: string };

/** Botão no visual da calculadora, para as telas do código do disfarce. */
export function CalcButton({ label, onPress, highlighted = false, disabled = false, testID }: Props) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, highlighted && styles.highlighted]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, backgroundColor: c.key, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, paddingVertical: 10 },
  highlighted: { backgroundColor: c.operatorKey },
  text: { color: c.text, fontSize: 18, fontWeight: "600", textAlign: "center" },
});
