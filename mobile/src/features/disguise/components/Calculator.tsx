import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { calculatorPalette as c } from "@/shared/ui/theme";
import { useCalculatorUnlock } from "../hooks/useCalculatorUnlock";
import { CalcKeypad } from "./CalcKeypad";

type Props = {
  onUnlock: () => void;
  onForgot?: () => void;
};

/** Tela de disfarce: calculadora funcional; o código seguido de "=" abre o app. */
export function Calculator({ onUnlock, onForgot }: Props) {
  const { display, onKey } = useCalculatorUnlock(onUnlock);
  return (
    <SafeAreaView style={styles.safe}>
      {/* Nada de dica na tela: só uma calculadora (sigilo total). */}
      <Text style={styles.display} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`Visor ${display}`}>
        {display}
      </Text>
      <CalcKeypad onKey={(k) => void onKey(k)} onHoldClear={onForgot} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background, justifyContent: "flex-end" },
  display: { color: c.text, fontSize: 64, textAlign: "right", paddingHorizontal: 24, paddingVertical: 16 },
});
