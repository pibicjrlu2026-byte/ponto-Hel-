import { Pressable, StyleSheet, Text, View } from "react-native";
import { calculatorPalette as c } from "@/shared/ui/theme";

const KEYS = [
  ["C", "÷", "×", "-"],
  ["7", "8", "9", "+"],
  ["4", "5", "6", ","],
  ["1", "2", "3", "="],
  ["0"],
];

/** Como o leitor de tela fala as teclas que são símbolos. */
const SPOKEN: Record<string, string> = { "-": "menos", C: "limpar", ",": "vírgula" };
const KEY_HEIGHT = 68;
/** IDs estáveis para automação (Maestro), sem símbolos. */
const KEY_IDS: Record<string, string> = { "÷": "div", "×": "mul", "-": "sub", "+": "add", ",": "comma", "=": "equals", C: "clear" };

const isOperatorKey = (k: string) => /[÷×+\-=]/.test(k);

/** Teclado da calculadora, usado no disfarce e na criação do código. */
export function CalcKeypad({ onKey, disabled = false }: { onKey: (key: string) => void; disabled?: boolean }) {
  return (
    <View style={styles.pad}>
      {KEYS.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((k) => (
            <Pressable
              key={k}
              testID={`calc-key-${KEY_IDS[k] ?? k}`}
              accessibilityRole="button"
              accessibilityLabel={SPOKEN[k] ?? k}
              accessibilityState={{ disabled }}
              disabled={disabled}
              onPress={() => onKey(k)}
              style={({ pressed }) => [styles.key, isOperatorKey(k) && styles.op, k === "C" && styles.clear, pressed && styles.pressed]}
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
  key: { flex: 1, minHeight: KEY_HEIGHT, borderRadius: KEY_HEIGHT / 2, backgroundColor: c.key, alignItems: "center", justifyContent: "center" },
  op: { backgroundColor: c.operatorKey },
  clear: { backgroundColor: c.clearKey },
  pressed: { opacity: 0.7 },
  keyText: { color: c.text, fontSize: 28, fontWeight: "500" },
});
