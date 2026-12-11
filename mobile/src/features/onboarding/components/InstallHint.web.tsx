import { useEffect, useState } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { TextLink } from "@/shared/ui/TextLink";
import { fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";
import { seenTips } from "../data/seenTips";
import { installPlatform, installSteps, type InstallPlatform } from "../domain/installHint";
import { useAppMode } from "../hooks/AppModeContext";

function detect(): InstallPlatform {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone = nav.standalone === true || (typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches);
  return installPlatform({ userAgent: nav.userAgent, platform: nav.platform, maxTouchPoints: nav.maxTouchPoints, standalone });
}

/**
 * Primeira visita pelo navegador do celular: ensina a pôr o app na tela inicial
 * (no iPhone é a única forma de usar o Ponto Helô sem App Store). Mostra uma vez,
 * já dentro do app (depois do tour e do código), e avisa em onDone ao fechar.
 */
export function InstallHint({ onDone }: { onDone?: () => void }) {
  const { mode } = useAppMode();
  const palette = usePalette();
  const [platform, setPlatform] = useState<InstallPlatform>(null);

  useEffect(() => {
    const found = detect();
    if (!found) return onDone?.();
    void seenTips.seen("installWebApp").then((seen) => (seen ? onDone?.() : setPlatform(found)));
  }, [onDone]);

  if (!platform) return null;
  const close = () => {
    void seenTips.markSeen("installWebApp");
    setPlatform(null);
    onDone?.();
  };
  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <View style={styles.backdrop}>
        <View testID="install-hint" style={[styles.sheet, { backgroundColor: palette.elevated }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
            Coloque o app na tela inicial
          </Text>
          {installSteps(platform, mode === "company").map((step) => (
            <View key={step.title} style={styles.step}>
              <Text style={[styles.stepTitle, { color: palette.text }]}>{step.title}</Text>
              <Text style={[styles.stepText, { color: palette.muted }]}>{step.text}</Text>
            </View>
          ))}
          <ActionButton testID="install-hint-ok" label="Entendi" variant="primary" onPress={close} />
          <TextLink label="Agora não" align="center" onPress={close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { margin: spacing.sm, padding: spacing.lg, borderRadius: radius.card, gap: spacing.md },
  title: { fontSize: fontSize.cardTitle, fontWeight: "700" },
  step: { gap: 2 },
  stepTitle: { fontSize: fontSize.body, fontWeight: "600" },
  stepText: { fontSize: fontSize.small, lineHeight: 20 },
});
