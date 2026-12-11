import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { calculatorPalette as c } from "@/shared/ui/theme";
import { prettyCode, spelled } from "../domain/disguiseCode";
import { DURESS_HINT, SETUP_PHASES, DISGUISE_LESSONS } from "../domain/disguiseHelp";
import type { SetupPurpose, SetupState, SetupStep } from "../domain/setupMachine";
import { useDisguiseSetup } from "../hooks/useDisguiseSetup";
import { CalcButton } from "./CalcButton";
import { CalcKeypad } from "./CalcKeypad";
import { DisguiseLessons } from "./DisguiseLessons";
import { PhaseDots } from "./PhaseDots";

const TITLE: Record<SetupStep, string> = {
  current: "Código atual",
  create: "Crie seu código",
  confirm: "Repita o código",
  saving: "Salvando…",
};

const HINT: Record<SetupStep, string> = {
  current: 'Digite e toque em "=".',
  create: 'Números que só você sabe. Depois, toque em "=".',
  confirm: 'Digite de novo e toque em "=".',
  saving: " ",
};

/** No código de coação, o primeiro passo confere o código principal. */
const DURESS_TITLE: Record<SetupStep, string> = { ...TITLE, current: "Seu código atual", create: "Código de coação" };

type Props = {
  changing?: boolean;
  purpose?: SetupPurpose;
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

/**
 * Cria (ou troca) o código do disfarce na própria calculadora (issue #57):
 * criar e repetir; salva sozinho quando os dois batem. No primeiro código vêm
 * mais duas fases curtas: como esconder o app e o que fazer se esquecer.
 */
export function DisguiseSetup({ changing = false, purpose = "main", onDone, onCancel, footer }: Props) {
  const duress = purpose === "duress";
  const teach = !changing && !duress;
  const [lesson, setLesson] = useState<number | null>(null);
  const { state, busy, onKey } = useDisguiseSetup(changing || duress, teach ? () => setLesson(0) : onDone, purpose);
  if (lesson !== null) {
    const next = () => (lesson + 1 < DISGUISE_LESSONS.length ? setLesson(lesson + 1) : onDone());
    return <DisguiseLessons key={lesson} step={lesson} code={state.first} onNext={next} />;
  }
  const title = (duress ? DURESS_TITLE : TITLE)[state.step];
  const hint = duress && state.step === "create" ? DURESS_HINT : HINT[state.step];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        {teach ? <PhaseDots at={0} total={SETUP_PHASES} /> : null}
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.text}>{hint}</Text>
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
  title: { color: c.text, fontSize: 30, fontWeight: "700" },
  text: { color: c.secondaryText, fontSize: 19 },
  error: { color: c.error, fontSize: 16, fontWeight: "600" },
  display: { color: c.text, fontSize: 48, textAlign: "right", paddingHorizontal: 24, paddingVertical: 8, minHeight: 72 },
  footer: { paddingHorizontal: 12, paddingBottom: 8 },
});
