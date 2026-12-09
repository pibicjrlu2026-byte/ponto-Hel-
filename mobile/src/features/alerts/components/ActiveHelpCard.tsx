import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafetyCodeCard } from "@/features/safetyCode/components/SafetyCodeCard";
import { ActionButton } from "@/shared/ui/ActionButton";
import { spacing, usePalette } from "@/shared/ui/theme";
import { useActiveHelp } from "../hooks/useActiveHelp";

/**
 * Depois do pedido: para qual ponto foi, o código de segurança dele (issue #106)
 * e o botão para ela cancelar e parar de compartilhar a localização (issue #146).
 */
export function ActiveHelpCard() {
  const palette = usePalette();
  const { help, cancel, cancelling } = useActiveHelp();
  // Fechar o código não esconde o cartão: o botão de cancelar continua à mão.
  const [codeHidden, setCodeHidden] = useState(false);
  if (!help) return null;
  return (
    <View style={styles.box}>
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
});
