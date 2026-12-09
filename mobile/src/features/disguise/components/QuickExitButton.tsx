import { Calculator } from "lucide-react-native";
import { Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { calculatorPalette as c, MIN_TOUCH } from "@/shared/ui/theme";

/** Abaixo do cabeçalho das telas e do botão "Minha conta" do mapa. */
const TOP_OFFSET = 72;
const SIZE = MIN_TOUCH;

/**
 * Saída rápida (issue #141): em qualquer tela do app da usuária, um toque volta
 * para a calculadora. Tem o ícone de calculadora, que combina com o disfarce.
 */
export function QuickExitButton({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      testID="quick-exit"
      accessibilityRole="button"
      accessibilityLabel="Sair rápido"
      accessibilityHint="Volta para a calculadora na hora"
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { top: insets.top + TOP_OFFSET, opacity: pressed ? 0.7 : 0.85 }]}
    >
      <Calculator size={24} color={c.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    right: 12,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: c.background,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
});
