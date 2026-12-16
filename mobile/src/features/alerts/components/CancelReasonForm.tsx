import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ErrorText, Field } from "@/shared/ui/Screen";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { CANCEL_REASON_MAX, CANCEL_REASONS, NO_REASON_WARNING } from "../domain/helpMessages";
import { QuickTags } from "./QuickTags";

type Props = {
  /** text null: ela não quer justificar. */
  justify: (text: string | null) => Promise<unknown>;
  onDone: () => void;
};

/** Por que cancelou (opcional), com o aviso do que acontece sem resposta. */
export function CancelReasonForm({ justify, onDone }: Props) {
  const p = usePalette();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const send = useGuardedAction(async () => {
    setError(null);
    try {
      await justify(text.trim());
      onDone();
    } catch {
      setError("Não foi possível enviar. Confira a internet e tente de novo.");
    }
  });
  // Se este aviso não chegar, o servidor conclui o mesmo quando o prazo passa.
  const skip = useGuardedAction(async () => {
    await justify(null).catch(() => undefined);
    onDone();
  });
  return (
    <>
      <Text style={[styles.question, { color: p.text }]}>Por que você cancelou? (opcional)</Text>
      <View testID="cancel-reason-warning" style={[styles.warning, { backgroundColor: p.warningSurface, borderColor: p.warning }]}>
        <Text style={[styles.warningText, { color: p.text }]}>{NO_REASON_WARNING}</Text>
      </View>
      <QuickTags tags={CANCEL_REASONS} value={text} onChange={setText} />
      <Field testID="cancel-reason" label="Conte com suas palavras" value={text} onChangeText={setText} multiline maxLength={CANCEL_REASON_MAX} />
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="cancel-reason-send" label="Enviar justificativa" variant="primary" busy={send.isRunning} busyLabel="Enviando…" disabled={!text.trim() || skip.isRunning} onPress={() => void send.trigger()} />
      <ActionButton testID="cancel-reason-skip" label="Não justificar" busy={skip.isRunning} busyLabel="Saindo…" disabled={send.isRunning} onPress={() => void skip.trigger()} />
    </>
  );
}

const styles = StyleSheet.create({
  question: { fontSize: 16, fontWeight: "700" },
  warning: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm },
  warningText: { fontSize: 15, lineHeight: 21 },
});
