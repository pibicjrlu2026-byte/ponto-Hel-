import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { calculatorPalette as c } from "@/shared/ui/theme";
import { prettyCode, spelled } from "../domain/disguiseCode";
import type { SetupState, SetupStep } from "../domain/setupMachine";
import { useDisguiseSetup } from "../hooks/useDisguiseSetup";
import { CalcButton } from "./CalcButton";
import { CalcKeypad } from "./CalcKeypad";

const TITLE: Record<SetupStep, string> = {
  current: "Código atual",
  create: "Crie um código",
  confirm: "Repita o código",
  saving: "Salvando…",
};

const HINT: Record<SetupStep, string> = {
  current: 'Digite e toque em "=".',
  create: '4 a 12 teclas, depois "=".',
  confirm: 'Digite de novo e toque em "=".',
  saving: " ",
};

type Props = {
  changing?: boolean;
  onDone: () => void;
  onCancel?: () => void;
  /** Rodapé quando não há "Cancelar" (no primeiro acesso, o botão de emergência). */
  footer?: ReactNode;
};

/** O código atual aparece mascarado; o novo aparece para a pessoa memorizar. */
function entryText({ step, entry, first }: SetupState): string {
  if (step === "saving") return prettyCode(first);
  if (!entry) return " ";
  return step === "current" ? "•".repeat(entry.length) : prettyCode(entry);
}

/** Pontinhos do passo atual (criar → repetir). */
function Dots({ step }: { step: SetupStep }) {
  if (step === "current") return null;
  const at = step === "create" ? 0 : 1;
  return (
    <View style={styles.dots} accessibilityLabel={`Passo ${at + 1} de 2`} accessible>
      {[0, 1].map((i) => (
        <View key={i} style={[styles.dot, { backgroundColor: i <= at ? c.operatorKey : c.key, width: i === at ? 22 : 8 }]} />
      ))}
    </View>
  );
}

/**
 * Cria (ou troca) o código do disfarce na própria calculadora (issue #57):
 * criar e repetir; salva sozinho quando os dois batem.
 */
export function DisguiseSetup({ changing = false, onDone, onCancel, footer }: Props) {
  const { state, busy, onKey } = useDisguiseSetup(changing, onDone);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Dots step={state.step} />
        <Text style={styles.title} accessibilityRole="header">
          {TITLE[state.step]}
        </Text>
        <Text style={styles.text}>{HINT[state.step]}</Text>
        {state.error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite" accessibilityRole="alert">
            {state.error}
          </Text>
        ) : null}
      </View>
      <View style={styles.flex} />
      <Text
        style={styles.display}
        numberOfLines={1}
        adjustsFontSizeToFit
        accessibilityLabel={state.entry ? `Digitado ${spelled(state.entry)}` : "Nada digitado"}
      >
        {entryText(state)}
      </Text>
      <CalcKeypad onKey={(k) => void onKey(k)} disabled={busy} />
      <View style={styles.footer}>{onCancel ? <CalcButton label="Cancelar" onPress={onCancel} /> : footer}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  flex: { flex: 1 },
  top: { padding: 20, gap: 8 },
  dots: { flexDirection: "row", gap: 6, marginBottom: 8 },
  dot: { height: 8, borderRadius: 4 },
  title: { color: c.text, fontSize: 28, fontWeight: "700" },
  text: { color: c.secondaryText, fontSize: 17 },
  error: { color: c.error, fontSize: 16, fontWeight: "600" },
  display: { color: c.text, fontSize: 48, textAlign: "right", paddingHorizontal: 24, paddingVertical: 8, minHeight: 72 },
  footer: { paddingHorizontal: 12, paddingBottom: 8 },
});
