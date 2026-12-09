import { StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CPF_MASK_LENGTH } from "@/features/auth/domain/cpf";
import { calculatorPalette as c, MIN_TOUCH } from "@/shared/ui/theme";
import { useRestartWithAccount } from "../hooks/useRestartWithAccount";
import { CalcButton } from "./CalcButton";

type Props = { onRestart: () => void; onCancel: () => void };

/**
 * Recomeço discreto quando ela esquece o código (issue #144), no visual da
 * calculadora e sem a marca: CPF e senha da conta deste celular.
 */
export function RestartWithAccount({ onRestart, onCancel }: Props) {
  const f = useRestartWithAccount(onRestart);
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.body}>
        <Text style={styles.title} accessibilityRole="header">
          Recomeçar
        </Text>
        <Text style={styles.text}>Entre com o CPF e a senha da sua conta para criar um código novo.</Text>
        <Text style={styles.label}>CPF</Text>
        <TextInput
          testID="restart-cpf"
          accessibilityLabel="CPF"
          style={styles.input}
          value={f.cpf}
          onChangeText={f.setCpf}
          keyboardType="number-pad"
          maxLength={CPF_MASK_LENGTH}
          placeholder="000.000.000-00"
          placeholderTextColor={c.mutedText}
          autoComplete="off"
        />
        <Text style={styles.label}>Senha</Text>
        <TextInput
          testID="restart-senha"
          accessibilityLabel="Senha"
          style={styles.input}
          value={f.password}
          onChangeText={f.setPassword}
          secureTextEntry
          autoComplete="current-password"
        />
        {f.error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite" accessibilityRole="alert">
            {f.error}
          </Text>
        ) : null}
      </View>
      <View style={styles.footer}>
        <CalcButton testID="restart-enviar" label={f.submitting ? "Aguarde…" : "Continuar"} highlighted disabled={f.submitting} onPress={() => void f.submit()} />
        <CalcButton label="Voltar" onPress={onCancel} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  body: { flex: 1, padding: 20, gap: 8 },
  title: { color: c.text, fontSize: 28, fontWeight: "700" },
  text: { color: c.secondaryText, fontSize: 17, marginBottom: 8 },
  label: { color: c.secondaryText, fontSize: 15, marginTop: 8 },
  input: { minHeight: MIN_TOUCH, borderRadius: 12, backgroundColor: c.key, color: c.text, fontSize: 18, paddingHorizontal: 16 },
  error: { color: c.error, fontSize: 16, fontWeight: "600", marginTop: 8 },
  footer: { padding: 12, gap: 12 },
});
