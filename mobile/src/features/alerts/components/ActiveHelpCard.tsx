import { StyleSheet, Text, View } from "react-native";
import { SafetyCodeCard } from "@/features/safetyCode/components/SafetyCodeCard";
import { ActionButton } from "@/shared/ui/ActionButton";
import { spacing, usePalette } from "@/shared/ui/theme";
import { useActiveHelp } from "../hooks/useActiveHelp";

/** Depois do pedido: para qual ponto foi e o código de segurança dele (issue #106). */
export function ActiveHelpCard() {
  const palette = usePalette();
  const { help, dismiss } = useActiveHelp();
  if (!help) return null;
  return (
    <View style={styles.box}>
      <Text style={[styles.title, { color: palette.text }]} accessibilityRole="header">
        Alerta enviado {help.pointName ? `para ${help.pointName}` : "ao ponto"}
      </Text>
      <SafetyCodeCard pointId={help.pointId} audience="vitima" unavailableText="O ponto encerrou o atendimento. O código não vale mais." />
      <ActionButton label="Fechar código" onPress={dismiss} accessibilityHint="Esconde o código. O trajeto continua compartilhado." />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  title: { fontSize: 18, fontWeight: "700", lineHeight: 24 },
});
