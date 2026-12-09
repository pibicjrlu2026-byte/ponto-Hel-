import { StyleSheet, Text, View } from "react-native";
import { CallButton } from "@/features/emergency/components/CallButton";
import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import { ActionButton } from "@/shared/ui/ActionButton";
import { spacing, usePalette } from "@/shared/ui/theme";
import { PENDING_TITLE, pendingMessage } from "../domain/pendingHelp";
import { usePendingHelp } from "../hooks/usePendingHelp";

/**
 * "O alerta ainda não saiu" (issue #75): fica à vista enquanto o pedido está
 * guardado no aparelho, com o 190 logo abaixo.
 */
export function PendingHelpCard() {
  const palette = usePalette();
  const { pending, note, retry, retrying, cancel, cancelling } = usePendingHelp();
  if (!pending) return null;
  return (
    <View style={styles.box} testID="pending-help" accessibilityLiveRegion="assertive">
      <Text style={[styles.title, { color: palette.text }]} accessibilityRole="header">
        {PENDING_TITLE}
      </Text>
      <Text style={[styles.text, { color: palette.text }]}>{pendingMessage(pending)}</Text>
      {note ? <Text style={[styles.text, { color: palette.text }]}>{note}</Text> : null}
      <CallButton
        testID="pending-call-190"
        number={EMERGENCY_NUMBER}
        label={`Ligar ${EMERGENCY_NUMBER} agora`}
        message="O alerta ainda não saiu. Você será levada ao discador com o número da Polícia Militar."
        variant="emergency"
      />
      <ActionButton testID="pending-retry" label="Tentar enviar agora" busy={retrying} busyLabel="Tentando…" onPress={() => void retry()} />
      <ActionButton
        testID="pending-cancel"
        label="Cancelar alerta"
        busy={cancelling}
        busyLabel="Cancelando…"
        onPress={() => void cancel()}
        accessibilityHint="O alerta não sai mais e é apagado do celular"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  title: { fontSize: 18, fontWeight: "700", lineHeight: 24 },
  text: { fontSize: 16, lineHeight: 22 },
});
