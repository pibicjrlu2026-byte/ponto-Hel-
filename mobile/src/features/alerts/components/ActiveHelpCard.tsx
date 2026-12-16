import { CircleCheck, Radio } from "lucide-react-native";
import { useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafetyCodeStrip } from "@/features/safetyCode/components/SafetyCodeCard";
import { ActionButton } from "@/shared/ui/ActionButton";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { trackingStore } from "../domain/activeHelp";
import { activeHelpStatus } from "../domain/helpMessages";
import { useActiveHelp } from "../hooks/useActiveHelp";
import { useHelpStatus } from "../hooks/useHelpStatus";

/**
 * Depois do pedido, só o que ela precisa agora: se o ponto já viu, e o código de
 * segurança dele (issue #106). Cancelar fica no rodapé, ao lado do 190.
 */
export function ActiveHelpCard() {
  const p = usePalette();
  const { help } = useActiveHelp();
  useHelpStatus();
  const tracking = useSyncExternalStore(trackingStore.subscribe, trackingStore.get) !== null;
  if (!help) return null;
  const { title, detail } = activeHelpStatus(help, tracking);
  const ok = help.acknowledged === true;
  const Icon = ok ? CircleCheck : Radio;
  return (
    <View testID="alerta-ativo" style={styles.box}>
      <View testID="help-status" accessibilityLiveRegion="polite" style={styles.status}>
        <View style={[styles.icon, { backgroundColor: ok ? p.successSurface : p.primarySurface }]}>
          <Icon size={22} color={ok ? p.success : p.primary} strokeWidth={2.4} />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: p.text }]} accessibilityRole="header">{title}</Text>
          <Text style={[styles.detail, { color: p.muted }]}>{detail}</Text>
        </View>
      </View>
      {help.pointId ? <SafetyCodeStrip pointId={help.pointId} unavailableText="O ponto encerrou o atendimento. O código não vale mais." /> : null}
    </View>
  );
}

/** Encerra o alerta e para de compartilhar a localização, depois de confirmar (issue #146). */
export function CancelHelpButton() {
  const { cancel, cancelling } = useActiveHelp();
  return (
    <ActionButton
      testID="cancel-help"
      label="Cancelar alerta"
      busy={cancelling}
      busyLabel="Cancelando…"
      onPress={() => void cancel()}
      accessibilityHint="Se você está bem: encerra o alerta e para de compartilhar sua localização"
    />
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  status: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, gap: 1 },
  title: { fontSize: 18, fontWeight: "800", lineHeight: 23 },
  detail: { fontSize: 14, lineHeight: 19 },
});
