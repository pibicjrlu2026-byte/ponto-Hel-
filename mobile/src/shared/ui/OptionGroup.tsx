import { StyleSheet, View } from "react-native";
import { ActionButton } from "./ActionButton";
import { spacing } from "./theme";

type Option<T extends string | number> = { value: T; label: string };

type Props<T extends string | number> = {
  options: readonly Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
  direction?: "row" | "column";
  /** Cada opção ganha o testID `${testID}-${valor}`. */
  testID?: string;
  disabled?: boolean;
};

/** Grupo de escolha única (papel no cadastro, nota, desfecho do atendimento). */
export function OptionGroup<T extends string | number>({ options, value, onChange, direction = "row", testID, disabled = false }: Props<T>) {
  return (
    <View accessibilityRole="radiogroup" style={direction === "row" ? styles.row : styles.column}>
      {options.map((o) => (
        <View key={String(o.value)} style={direction === "row" ? styles.flex : undefined}>
          <ActionButton testID={testID ? `${testID}-${o.value}` : undefined} label={o.label} accessibilityRole="radio" selected={o.value === value} disabled={disabled} onPress={() => onChange(o.value)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  column: { gap: spacing.sm },
  // Largura do texto e quebra de linha entre opções; com flexBasis 0 muitas
  // opções (tipos de comércio) se espremiam numa linha só, letra por letra.
  flex: { flexGrow: 1, flexBasis: "auto" },
});
