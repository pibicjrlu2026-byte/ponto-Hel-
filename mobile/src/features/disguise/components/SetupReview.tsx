import { StyleSheet, Text, View } from "react-native";
import { calculatorPalette as c } from "@/shared/ui/theme";
import { prettyCode, spelled } from "../domain/disguiseCode";
import { CalcButton } from "./CalcButton";

type Props = { code: string; saving: boolean; onSave: () => void; onRedo: () => void };

export function SetupReview({ code, saving, onSave, onRedo }: Props) {
  return (
    <View style={styles.review}>
      <Text style={styles.label}>Para abrir o app, digite</Text>
      <Text style={styles.code} accessibilityLabel={`Código ${spelled(code)}, depois igual`}>
        {prettyCode(code)} =
      </Text>
      <Text style={styles.text}>Guarde esse código: ele não pode ser recuperado.</Text>
      <CalcButton testID="disguise-save" label={saving ? "Salvando…" : "Salvar código"} highlighted disabled={saving} onPress={onSave} />
      <CalcButton testID="disguise-redo" label="Fazer outro código" onPress={onRedo} />
    </View>
  );
}

const styles = StyleSheet.create({
  review: { padding: 20, gap: 12 },
  label: { color: c.mutedText, fontSize: 16 },
  code: { color: c.text, fontSize: 44, fontWeight: "700" },
  text: { color: c.secondaryText, fontSize: 16, lineHeight: 22 },
});
