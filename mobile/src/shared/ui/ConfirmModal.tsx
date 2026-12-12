import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "./ActionButton";
import { depth, radius, spacing, usePalette } from "./theme";

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  /** Conteúdo extra (checklist, campo de motivo…). */
  children?: ReactNode;
  confirmLabel: string;
  /** "danger": desativar, apagar. Mostra o título em vermelho e o botão de perigo. */
  tone?: "primary" | "danger";
  busy?: boolean;
  busyLabel?: string;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  testID?: string;
};

/**
 * Janela de confirmação dentro do app (funciona igual no celular e no
 * navegador, onde o alerta do sistema não aparece). Fundo escurecido, título
 * claro e dois botões: confirmar e cancelar.
 */
export function ConfirmModal({ visible, title, message, children, confirmLabel, tone = "primary", busy, busyLabel, confirmDisabled, onConfirm, onCancel, testID }: Props) {
  const p = usePalette();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Fechar" onPress={onCancel} />
        <View testID={testID} accessibilityViewIsModal style={[styles.card, depth, { backgroundColor: p.elevated, borderColor: tone === "danger" ? p.danger : p.border }]}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={[styles.title, { color: tone === "danger" ? p.danger : p.text }]}>
              {title}
            </Text>
            {message ? <Text style={[styles.message, { color: p.text }]}>{message}</Text> : null}
            {children}
            <ActionButton
              testID={testID ? `${testID}-confirmar` : undefined}
              label={confirmLabel}
              variant={tone === "danger" ? "emergency" : "primary"}
              busy={busy}
              busyLabel={busyLabel}
              disabled={confirmDisabled}
              onPress={onConfirm}
            />
            <ActionButton testID={testID ? `${testID}-cancelar` : undefined} label="Cancelar" variant="secondary" onPress={onCancel} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(20,16,20,0.55)", justifyContent: "center", padding: spacing.lg },
  card: { borderRadius: radius.card, borderWidth: 2, maxHeight: "90%", maxWidth: 520, width: "100%", alignSelf: "center" },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { fontSize: 22, fontWeight: "800" },
  message: { fontSize: 16, lineHeight: 23 },
});
