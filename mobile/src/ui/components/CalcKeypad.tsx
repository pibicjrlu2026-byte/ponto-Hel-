import { Pressable, StyleSheet, Text, View } from "react-native";

const KEYS = [
  ["C", "÷", "×", "-"],
  ["7", "8", "9", "+"],
  ["4", "5", "6", ","],
  ["1", "2", "3", "="],
  ["0"],
];

/** Teclado da calculadora, usado no disfarce e na criação do código. */
export function CalcKeypad({ onKey, disabled = false }: { onKey: (key: string) => void; disabled?: boolean }) {
  return (
    <View style={styles.pad}>
      {KEYS.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((k) => (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={k === "-" ? "menos" : k === "C" ? "limpar" : k}
              disabled={disabled}
              onPress={() => onKey(k)}
              style={({ pressed }) => [styles.key, /[÷×+\-=]/.test(k) && styles.op, k === "C" && styles.clear, pressed && styles.pressed]}
            >
              <Text style={styles.keyText}>{k}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { padding: 12, gap: 12 },
  row: { flexDirection: "row", gap: 12 },
  key: { flex: 1, height: 68, borderRadius: 34, backgroundColor: "#333336", alignItems: "center", justifyContent: "center" },
  op: { backgroundColor: "#FF9F0A" },
  clear: { backgroundColor: "#A5A5A5" },
  pressed: { opacity: 0.7 },
  keyText: { color: "#FFFFFF", fontSize: 28, fontWeight: "500" },
});
