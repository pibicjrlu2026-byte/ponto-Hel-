import { X } from "lucide-react-native";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { noSelect } from "./noSelect";
import { fontSize, radius, spacing, usePalette } from "./theme";

type Props = {
  visible: boolean;
  title: string;
  children: ReactNode;
  /** Ações fixas embaixo, sempre à vista. */
  footer?: ReactNode;
  onClose: () => void;
  /** Salvando: não fecha por engano. */
  busy?: boolean;
  testID?: string;
};

/** Folha que sobe de baixo: alça, título e um único X para fechar. Usada em toda edição. */
export function BottomSheet({ visible, title, children, footer, onClose, busy = false, testID }: Props) {
  const p = usePalette();
  const reduceMotion = useReduceMotion();
  const { bottom } = useSafeAreaInsets();
  const close = () => {
    if (!busy) onClose();
  };
  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? "none" : "slide"} onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.backdrop}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
        <View testID={testID} accessibilityViewIsModal style={[styles.sheet, { backgroundColor: p.surface3 }]}>
          <View style={[styles.handle, { backgroundColor: p.controlOutline }]} />
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>{title}</Text>
            <Pressable testID={testID ? `${testID}-fechar` : undefined} accessibilityRole="button" accessibilityLabel="Fechar" disabled={busy} onPress={close} hitSlop={8} style={({ pressed }) => [styles.close, noSelect, { backgroundColor: p.surface2, opacity: pressed ? 0.7 : 1 }]}>
              <X size={20} color={p.text} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          <View style={[styles.footer, footer ? { borderTopColor: p.divider, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.md } : null, { paddingBottom: Math.max(bottom, spacing.md) }]}>{footer}</View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(20,16,20,0.6)", justifyContent: "flex-end" },
  sheet: { maxHeight: "92%", width: "100%", maxWidth: 640, alignSelf: "center", borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, overflow: "hidden" },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginTop: spacing.sm },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xs },
  title: { flex: 1, fontSize: fontSize.cardTitle, fontWeight: "800" },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.md },
  footer: { paddingHorizontal: spacing.lg, gap: spacing.xs },
});
