import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { calculatorPalette as c } from "@/shared/ui/theme";
import { useCalculatorUnlock } from "../hooks/useCalculatorUnlock";
import { CalcKeypad } from "./CalcKeypad";

type Props = {
  onUnlock: () => void;
  onForgot?: () => void;
  /** Texto pequeno no alto (ex.: logo depois de criar o código, issue #180). */
  hint?: string;
};

/** Tela de disfarce: calculadora funcional; o código seguido de "=" abre o app. */
export function Calculator({ onUnlock, onForgot, hint }: Props) {
  const { display, onKey } = useCalculatorUnlock(onUnlock);
  return (
    <SafeAreaView style={styles.safe}>
      {hint ? (
        <Text testID="calculator-hint" style={styles.hint} accessibilityLiveRegion="polite">
          {hint}
        </Text>
      ) : null}
      <Text style={styles.display} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`Visor ${display}`}>
        {display}
      </Text>
      <CalcKeypad onKey={(k) => void onKey(k)} onHoldClear={onForgot} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background, justifyContent: "flex-end" },
  hint: { color: c.secondaryText, fontSize: 15, textAlign: "center", paddingHorizontal: 24, paddingTop: 16, marginBottom: "auto" },
  display: { color: c.text, fontSize: 64, textAlign: "right", paddingHorizontal: 24, paddingVertical: 16 },
});
