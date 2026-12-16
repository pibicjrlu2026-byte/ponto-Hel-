import { useSyncExternalStore } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { ActionButton } from "./ActionButton";
import { appAlertStore } from "./appAlert";
import { radius, spacing, useDepth, usePalette } from "./theme";

/** Mostra os avisos do app no navegador (no celular, o sistema já mostra). */
export function AppAlertHost() {
  const p = usePalette();
  const depth = useDepth();
  const reduceMotion = useReduceMotion();
  const alert = useSyncExternalStore(appAlertStore.subscribe, appAlertStore.current, appAlertStore.current);
  if (Platform.OS !== "web" || !alert) return null;
  // Ação primeiro, "Cancelar" por último, como nas outras confirmações do app.
  const buttons = [...alert.buttons].sort((a, b) => Number(a.style === "cancel") - Number(b.style === "cancel"));
  const cancel = alert.buttons.find((b) => b.style === "cancel") ?? null;
  const dismiss = () => appAlertStore.close(alert.id, cancel);
  return (
    <Modal key={alert.id} visible transparent animationType={reduceMotion ? "none" : "fade"} onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Fechar aviso" onPress={dismiss} />
        <View testID="app-alert" accessibilityViewIsModal accessibilityRole="alert" style={[styles.card, depth, { backgroundColor: p.surface3, borderColor: p.border }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>{alert.title}</Text>
          {alert.message ? <Text style={[styles.message, { color: p.muted }]}>{alert.message}</Text> : null}
          {buttons.map((b, i) => (
            <ActionButton
              key={`${b.text}-${i}`}
              testID={`app-alert-${i}`}
              label={b.text ?? "Entendi"}
              variant={b.style === "cancel" ? "secondary" : i === 0 ? "primary" : b.style === "destructive" ? "danger" : "secondary"}
              onPress={() => appAlertStore.close(alert.id, b)}
            />
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(20,16,20,0.6)", justifyContent: "center", padding: spacing.lg },
  card: { borderRadius: radius.card, borderWidth: 1, width: "100%", maxWidth: 420, alignSelf: "center", padding: spacing.lg, gap: spacing.sm },
  title: { fontSize: 21, fontWeight: "800" },
  message: { fontSize: 16, lineHeight: 23, marginBottom: spacing.xs },
});
