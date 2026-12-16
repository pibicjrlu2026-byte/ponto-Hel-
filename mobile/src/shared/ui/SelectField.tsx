import { Check, ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "./BottomSheet";
import { noSelect } from "./noSelect";
import { fontSize, MIN_TOUCH, radius, spacing, usePalette } from "./theme";

type Props<T extends string | number> = { label: string; options: readonly { value: T; label: string }[]; value: T | null; onChange: (value: T) => void; placeholder?: string; disabled?: boolean; testID?: string };

/** Campo com lista: mostra só o escolhido e abre as opções ao tocar. */
export function SelectField<T extends string | number>({ label, options, value, onChange, placeholder = "Escolher", disabled = false, testID }: Props<T>) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === value);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: p.text }]}>{label}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="combobox"
        accessibilityLabel={`${label}: ${chosen?.label ?? "não escolhido"}`}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.input, noSelect, { backgroundColor: p.inputBackground, borderColor: open ? p.focusBorder : p.inputBorder, opacity: pressed || disabled ? 0.8 : 1 }]}
      >
        <Text numberOfLines={1} selectable={false} style={[styles.value, { color: chosen ? p.text : p.placeholder }]}>{chosen?.label ?? placeholder}</Text>
        <ChevronDown size={20} color={p.muted} />
      </Pressable>
      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        <View accessibilityRole="radiogroup">
          {options.map((o) => {
            const on = o.value === value;
            return (
              <Pressable
                key={String(o.value)}
                testID={testID ? `${testID}-${o.value}` : undefined}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.option, noSelect, (on || pressed) && { backgroundColor: p.primarySurface }]}
              >
                <Text selectable={false} style={[styles.value, { color: on ? p.primary : p.text, fontWeight: on ? "700" : "500" }]}>{o.label}</Text>
                {on ? <Check size={20} color={p.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: "700" },
  input: { minHeight: MIN_TOUCH, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  value: { flex: 1, fontSize: fontSize.input },
  option: { minHeight: MIN_TOUCH, borderRadius: radius.md, paddingHorizontal: spacing.sm, flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
