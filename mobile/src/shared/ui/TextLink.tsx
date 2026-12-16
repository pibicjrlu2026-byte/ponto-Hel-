import { Pressable, StyleSheet, Text } from "react-native";
import { fontSize, MIN_TOUCH, usePalette } from "./theme";

type Props = {
  label: string;
  onPress: () => void;
  /** Nome para leitor de tela quando o texto curto não diz tudo (ex.: "Ver todos"). */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  /** "danger": desativar, descartar. */
  tone?: "primary" | "danger";
  align?: "left" | "right" | "center";
};

/**
 * Ação de apoio só com texto na cor da marca: tira peso visual da tela sem
 * perder a área de toque mínima (issue #72).
 */
export function TextLink({ label, onPress, accessibilityLabel, accessibilityHint, testID, align = "left", tone = "primary" }: Props) {
  const palette = usePalette();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.base, { alignSelf: align === "right" ? "flex-end" : align === "center" ? "center" : "flex-start", opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={[styles.label, { color: palette[tone] }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: MIN_TOUCH, justifyContent: "center" },
  label: { fontSize: fontSize.body, fontWeight: "600" },
});
