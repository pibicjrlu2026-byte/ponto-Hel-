import { Pressable, StyleSheet, Text, type PressableProps } from "react-native";
import { MIN_TOUCH } from "@/lib/theme";

type Props = Omit<PressableProps, "children" | "style"> & {
  label: string;
  busyLabel?: string;
  busy?: boolean;
  background: string;
  color: string;
};

/** Botão com altura mínima, texto que quebra linha em vez de cortar e estado ocupado. */
export function ActionButton({ label, busyLabel, busy = false, background, color, disabled, ...rest }: Props) {
  const text = busy && busyLabel ? busyLabel : label;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ busy, disabled: Boolean(disabled) || busy }}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: background, opacity: disabled || busy ? 0.6 : pressed ? 0.85 : 1 },
      ]}
      {...rest}
    >
      <Text style={[styles.label, { color }]}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 17, fontWeight: "700", textAlign: "center" },
});
