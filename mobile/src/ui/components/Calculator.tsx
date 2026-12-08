import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { initialCalc, press, type CalcState } from "@/domain/calculator";
import { checkDisguisePin } from "@/data/disguise";

const KEYS = [
  ["C", "÷", "×", "-"],
  ["7", "8", "9", "+"],
  ["4", "5", "6", ","],
  ["1", "2", "3", "="],
  ["0"],
];

/** Tela de disfarce: calculadora funcional. O PIN seguido de "=" abre o app. */
export function Calculator({ onUnlock }: { onUnlock: () => void }) {
  const [state, setState] = useState<CalcState>(initialCalc);
  const [checking, setChecking] = useState(false);

  async function onKey(key: string) {
    if (key === "=" && state.typed.length >= 4 && !checking) {
      setChecking(true);
      const result = await checkDisguisePin(state.typed);
      setChecking(false);
      if (result.ok) {
        setState(initialCalc);
        return onUnlock();
      }
    }
    setState((s) => press(s, key));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.display} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`Visor ${state.display}`}>
        {state.display}
      </Text>
      <View style={styles.pad}>
        {KEYS.map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((k) => (
              <Pressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={k}
                onPress={() => void onKey(k)}
                style={({ pressed }) => [styles.key, k === "0" && styles.wide, /[÷×+\-=]/.test(k) && styles.op, pressed && styles.pressed]}
              >
                <Text style={styles.keyText}>{k}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#1C1C1E", justifyContent: "flex-end" },
  display: { color: "#FFFFFF", fontSize: 64, textAlign: "right", paddingHorizontal: 24, paddingVertical: 16 },
  pad: { padding: 12, gap: 12 },
  row: { flexDirection: "row", gap: 12 },
  key: { flex: 1, height: 72, borderRadius: 36, backgroundColor: "#333336", alignItems: "center", justifyContent: "center" },
  wide: { flex: 1 },
  op: { backgroundColor: "#FF9F0A" },
  pressed: { opacity: 0.7 },
  keyText: { color: "#FFFFFF", fontSize: 28, fontWeight: "500" },
});
