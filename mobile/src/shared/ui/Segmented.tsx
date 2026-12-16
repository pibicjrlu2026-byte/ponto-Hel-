import { Pressable, StyleSheet, Text, View } from "react-native";
import { noSelect } from "./noSelect";
import { webTransition } from "./motion";
import { radius, usePalette } from "./theme";

/** Escolha única em partes iguais, numa linha só. */
export function Segmented<T extends string>({ options, value, onChange, testID }: { options: readonly { value: T; label: string }[]; value: T | null; onChange: (value: T) => void; testID?: string }) {
  const p = usePalette();
  return (
    <View accessibilityRole="radiogroup" style={[styles.track, { backgroundColor: p.surface, borderColor: p.border }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} testID={testID ? `${testID}-${o.value}` : undefined} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={o.label} onPress={() => onChange(o.value)} style={[styles.part, noSelect, webTransition("background-color"), on && { backgroundColor: p.selected }]}>
            <Text numberOfLines={1} adjustsFontSizeToFit selectable={false} style={[styles.text, { color: on ? p.onSelected : p.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: "row", borderWidth: 1, borderRadius: radius.md, padding: 3, gap: 3 },
  part: { flex: 1, minWidth: 0, minHeight: 44, borderRadius: radius.md - 3, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  text: { fontSize: 13, fontWeight: "700" },
});
