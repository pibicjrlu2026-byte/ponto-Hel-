import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { calculatorPalette as c } from "@/shared/ui/theme";
import { prettyCode, spelled } from "../domain/disguiseCode";
import type { SetupState, SetupStep } from "../domain/setupMachine";
import { useDisguiseSetup } from "../hooks/useDisguiseSetup";
import { CalcButton } from "./CalcButton";
import { CalcKeypad } from "./CalcKeypad";
import { SetupReview } from "./SetupReview";

const TITLE: Record<SetupStep, string> = {
  current: "Digite o código atual",
  create: "Crie seu código",
  confirm: "Repita o código",
  review: "Confira seu código",
};

const HINT: Record<SetupStep, string | null> = {
  current: 'Use o teclado abaixo e toque em "=".',
  create: 'Digite de 4 a 12 teclas e toque em "=". Vale número repetido, em sequência e conta: 1111, 1234, 12+12, 7×7.',
  confirm: 'Digite o mesmo código e toque em "=".',
  review: null,
};

const INTRO = 'O Ponto Helô abre como uma calculadora. Para entrar, você digita seu código e toca em "=".';

type Props = {
  changing?: boolean;
  onDone: () => void;
  onCancel?: () => void;
  /** Rodapé quando não há "Cancelar" (no primeiro acesso, o botão de emergência). */
  footer?: ReactNode;
};

/** O código atual aparece mascarado; o novo aparece para a pessoa conferir. */
function entryText({ step, entry }: SetupState): string {
  if (!entry) return " ";
  return step === "current" ? "•".repeat(entry.length) : prettyCode(entry);
}

/**
 * Cria (ou troca) o código do disfarce na própria calculadora (issue #57):
 * a pessoa vê exatamente as teclas que vai usar para abrir o app.
 */
export function DisguiseSetup({ changing = false, onDone, onCancel, footer }: Props) {
  const { state, checking, onKey, save, saving, redo } = useDisguiseSetup(changing, onDone);
  const hint = HINT[state.step];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.top} keyboardShouldPersistTaps="handled">
        <Text style={styles.step}>{changing ? "Trocar código do disfarce" : "Proteja o app"}</Text>
        <Text style={styles.title} accessibilityRole="header">
          {TITLE[state.step]}
        </Text>
        {state.step === "create" && !changing ? <Text style={styles.text}>{INTRO}</Text> : null}
        {hint ? <Text style={styles.text}>{hint}</Text> : null}
        {state.error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite" accessibilityRole="alert">
            {state.error}
          </Text>
        ) : null}
      </ScrollView>

      {state.step === "review" ? (
        <SetupReview code={state.first} saving={saving} onSave={() => void save()} onRedo={redo} />
      ) : (
        <>
          <Text
            style={styles.display}
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityLabel={state.entry ? `Digitado ${spelled(state.entry)}` : "Nada digitado"}
          >
            {entryText(state)}
          </Text>
          <CalcKeypad onKey={(k) => void onKey(k)} disabled={checking} />
        </>
      )}

      <View style={styles.footer}>{onCancel ? <CalcButton label="Cancelar" onPress={onCancel} /> : footer}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  top: { padding: 20, gap: 8 },
  step: { color: c.mutedText, fontSize: 15 },
  title: { color: c.text, fontSize: 26, fontWeight: "700" },
  text: { color: c.secondaryText, fontSize: 16, lineHeight: 22 },
  error: { color: c.error, fontSize: 16, fontWeight: "600" },
  display: { color: c.text, fontSize: 48, textAlign: "right", paddingHorizontal: 24, paddingVertical: 8, minHeight: 72 },
  footer: { paddingHorizontal: 12, paddingBottom: 8 },
});
