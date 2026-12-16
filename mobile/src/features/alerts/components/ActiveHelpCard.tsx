import { useState, useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafetyCodeCard } from "@/features/safetyCode/components/SafetyCodeCard";
import { ActionButton } from "@/shared/ui/ActionButton";
import { spacing, usePalette } from "@/shared/ui/theme";
import { trackingStore } from "../domain/activeHelp";
import { activeHelpStatus } from "../domain/helpMessages";
import { useActiveHelp } from "../hooks/useActiveHelp";
import { useHelpStatus } from "../hooks/useHelpStatus";

/**
 * Depois do pedido: para qual ponto foi, o código de segurança dele (issue #106)
 * e o botão para ela cancelar e parar de compartilhar a localização (issue #146).
 */
export function ActiveHelpCard() {
  const palette = usePalette();
  const { help, cancel, cancelling } = useActiveHelp();
  useHelpStatus();
  const tracking = useSyncExternalStore(trackingStore.subscribe, trackingStore.get) !== null;
  // Fechar o código não esconde o cartão: o botão de cancelar continua à mão.
  const [codeHidden, setCodeHidden] = useState(false);
  if (!help) return null;
  return (
    <View style={styles.box}>
      <View style={[styles.status, { backgroundColor: palette.primarySurface }]}>
        <View style={[styles.dot, { backgroundColor: palette.primary }]} />
        <Text testID="help-status" accessibilityLiveRegion="polite" style={[styles.statusText, { color: palette.text }]}>{activeHelpStatus(help, tracking)}</Text>
      </View>
      <Text style={[styles.title, { color: palette.text }]} accessibilityRole="header">
        {help.pointId ? `Alerta enviado ${help.pointName ? `para ${help.pointName}` : "ao ponto"}` : "Alerta enviado aos contatos"}
      </Text>
      {help.pointId && !codeHidden ? (
        <SafetyCodeCard pointId={help.pointId} audience="vitima" unavailableText="O ponto encerrou o atendimento. O código não vale mais." />
      ) : null}
      <ActionButton
        testID="cancel-help"
        label="Cancelar alerta / estou bem"
        busy={cancelling}
        busyLabel="Cancelando…"
        onPress={() => void cancel()}
        accessibilityHint="Encerra o alerta e para de compartilhar sua localização"
      />
      {help.pointId ? (
        <ActionButton
          label={codeHidden ? "Mostrar código" : "Fechar código"}
          onPress={() => setCodeHidden((h) => !h)}
          accessibilityHint={codeHidden ? "Mostra o código de segurança do ponto" : "Esconde o código. O alerta e o trajeto continuam."}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  title: { fontSize: 18, fontWeight: "700", lineHeight: 24 },
  status: { flexDirection: "row", alignItems: "center", gap: spacing.xs, borderRadius: 12, paddingHorizontal: spacing.sm, paddingVertical: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  statusText: { flex: 1, fontSize: 14, fontWeight: "700" },
});
