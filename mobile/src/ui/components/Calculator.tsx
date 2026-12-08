import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { initialCalc, press, type CalcState } from "@/domain/calculator";
import { CODE_MIN } from "@/domain/validation";
import { checkDisguisePin } from "@/data/disguise";
import { CalcKeypad } from "./CalcKeypad";

/**
 * Tela de disfarce: calculadora funcional. O código (números, operadores e
 * vírgula, como "12+12") seguido de "=" abre o app. Errar não mostra nada:
 * a conta aparece normalmente.
 */
export function Calculator({ onUnlock }: { onUnlock: () => void }) {
  const [state, setState] = useState<CalcState>(initialCalc);
  const [checking, setChecking] = useState(false);

  async function onKey(key: string) {
    if (key === "=" && state.typed.length >= CODE_MIN && !checking) {
      setChecking(true);
      const result = await checkDisguisePin(state.typed).catch(() => ({ ok: false as const, waitMs: 0 }));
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
      <CalcKeypad onKey={(k) => void onKey(k)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#1C1C1E", justifyContent: "flex-end" },
  display: { color: "#FFFFFF", fontSize: 64, textAlign: "right", paddingHorizontal: 24, paddingVertical: 16 },
});
