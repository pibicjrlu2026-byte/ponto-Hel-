import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { checkDisguisePin, setDisguisePin } from "@/data/disguise";
import { currentChecked, prettyCode, redoSetup, setupKey, startSetup, type SetupState } from "@/domain/disguiseSetup";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { CalcKeypad } from "./CalcKeypad";
import { EmergencyButton } from "./EmergencyButton";

const TITLE: Record<SetupState["step"], string> = {
  current: "Digite o código atual",
  create: "Crie seu código",
  confirm: "Repita o código",
  review: "Confira seu código",
};

const HINT: Record<SetupState["step"], string> = {
  current: 'Use o teclado abaixo e toque em "=".',
  create: 'Digite de 4 a 12 teclas e toque em "=". Vale número repetido, em sequência e conta: 1111, 1234, 12+12, 7×7.',
  confirm: 'Digite o mesmo código e toque em "=".',
  review: "",
};

type Props = { changing?: boolean; onDone: () => void; onCancel?: () => void };

/**
 * Cria (ou troca) o código do disfarce na própria calculadora (issue #57):
 * a pessoa vê exatamente as teclas que vai usar para abrir o app.
 */
export function DisguiseSetup({ changing = false, onDone, onCancel }: Props) {
  const [state, setState] = useState<SetupState>(() => startSetup(changing));
  const [checking, setChecking] = useState(false);

  async function onKey(key: string) {
    const [next, effect] = setupKey(state, key);
    setState(next);
    if (effect?.type === "checkCurrent") {
      setChecking(true);
      const r = await checkDisguisePin(effect.code).catch(() => ({ ok: false as const, waitMs: 0 }));
      setChecking(false);
      setState((s) => currentChecked(s, r.ok, r.ok ? 0 : r.waitMs));
    }
  }

  const save = useGuardedAction(async () => {
    await setDisguisePin(state.first);
    onDone();
  });

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.top} keyboardShouldPersistTaps="handled">
        <Text style={styles.step}>{changing ? "Trocar código do disfarce" : "Proteja o app"}</Text>
        <Text style={styles.title} accessibilityRole="header">{TITLE[state.step]}</Text>
        {state.step === "create" && !changing ? (
          <Text style={styles.text}>O Ponto Helô abre como uma calculadora. Para entrar, você digita seu código e toca em "=".</Text>
        ) : null}
        {HINT[state.step] ? <Text style={styles.text}>{HINT[state.step]}</Text> : null}
        {state.error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {state.error}
          </Text>
        ) : null}
      </ScrollView>

      {state.step === "review" ? (
        <View style={styles.review}>
          <Text style={styles.label}>Para abrir o app, digite</Text>
          <Text style={styles.code} accessibilityLabel={`Código ${state.first.split("").join(" ")}, depois igual`}>
            {prettyCode(state.first)} =
          </Text>
          <Text style={styles.text}>Guarde esse código: ele não pode ser recuperado.</Text>
          <Pressable accessibilityRole="button" style={[styles.button, styles.primary]} disabled={save.isRunning} onPress={() => void save.trigger()}>
            <Text style={styles.buttonText}>{save.isRunning ? "Salvando…" : "Salvar código"}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.button} onPress={() => setState(redoSetup())}>
            <Text style={styles.buttonText}>Fazer outro código</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={styles.display} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={state.entry ? `Digitado ${state.entry.split("").join(" ")}` : "Nada digitado"}>
            {state.entry ? (state.step === "current" ? "•".repeat(state.entry.length) : prettyCode(state.entry)) : " "}
          </Text>
          <CalcKeypad onKey={(k) => void onKey(k)} disabled={checking} />
        </>
      )}

      <View style={styles.footer}>
        {onCancel ? (
          <Pressable accessibilityRole="button" style={styles.button} onPress={onCancel}>
            <Text style={styles.buttonText}>Cancelar</Text>
          </Pressable>
        ) : (
          <EmergencyButton />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#1C1C1E" },
  top: { padding: 20, gap: 8 },
  step: { color: "#B4B4BE", fontSize: 15 },
  title: { color: "#FFFFFF", fontSize: 26, fontWeight: "700" },
  text: { color: "#D8D8DE", fontSize: 16, lineHeight: 22 },
  error: { color: "#FFB4AB", fontSize: 16, fontWeight: "600" },
  display: { color: "#FFFFFF", fontSize: 48, textAlign: "right", paddingHorizontal: 24, paddingVertical: 8, minHeight: 72 },
  review: { padding: 20, gap: 12 },
  label: { color: "#B4B4BE", fontSize: 16 },
  code: { color: "#FFFFFF", fontSize: 44, fontWeight: "700" },
  button: { minHeight: 52, borderRadius: 26, backgroundColor: "#333336", alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  primary: { backgroundColor: "#FF9F0A" },
  buttonText: { color: "#FFFFFF", fontSize: 18, fontWeight: "600" },
  footer: { paddingHorizontal: 12, paddingBottom: 8 },
});
