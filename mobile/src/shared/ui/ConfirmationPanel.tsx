import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react-native";
import { Enter, Pop } from "./motion";
import { Card } from "./Screen";
import { spacing, usePalette } from "./theme";
import { StyleSheet, Text, View } from "react-native";

type Props = {
  title: string;
  message: string;
  children?: ReactNode;
  testID?: string;
};

/** Confirmação de resultado para operações concluídas, com próximo passo claro. */
export function ConfirmationPanel({ title, message, children, testID }: Props) {
  const p = usePalette();
  return (
    <Enter>
    <Card testID={testID} highlighted raised>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: p.successSurface }]}>
          <Pop><CheckCircle2 size={22} color={p.success} strokeWidth={2.5} /></Pop>
        </View>
        <View accessibilityLiveRegion="polite" style={styles.copy}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>{title}</Text>
          <Text style={[styles.message, { color: p.muted }]}>{message}</Text>
        </View>
      </View>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </Card>
    </Enter>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, gap: 3 },
  title: { fontSize: 18, fontWeight: "800" },
  message: { fontSize: 14, lineHeight: 20 },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
