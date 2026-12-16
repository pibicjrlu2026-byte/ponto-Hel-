import { CloudOff, Inbox, type LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "./ActionButton";
import { Enter } from "./motion";
import { radius, spacing, usePalette } from "./theme";

type Tone = "danger" | "info";

function StatePanel({ icon: Icon, tone, title, message, testID, alert, children }: { icon: LucideIcon; tone: Tone; title: string; message?: string | null; testID?: string; alert?: boolean; children?: ReactNode }) {
  const p = usePalette();
  return (
    <Enter testID={testID} style={[styles.panel, { backgroundColor: p.surface, borderColor: p.border }]}>
      <View style={[styles.icon, { backgroundColor: p[`${tone}Surface`] }]}>
        <Icon size={26} color={p[tone]} strokeWidth={2.2} />
      </View>
      <View accessibilityRole={alert ? "alert" : undefined} accessibilityLiveRegion="polite" style={styles.copy}>
        <Text style={[styles.title, { color: p.text }]}>{title}</Text>
        {message ? <Text style={[styles.message, { color: p.muted }]}>{message}</Text> : null}
      </View>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </Enter>
  );
}

type ErrorProps = { title: string; message?: string | null; onRetry?: () => void; testID?: string; children?: ReactNode };

/** Não deu para carregar: o que houve, o que fazer e o botão para tentar de novo. */
export function ErrorState({ title, message = "Confira a internet e tente de novo.", onRetry, testID = "error-state", children }: ErrorProps) {
  return (
    <StatePanel icon={CloudOff} tone="danger" title={title} message={message} testID={testID} alert>
      {onRetry ? <ActionButton testID={`${testID}-retry`} label="Tentar de novo" variant="primary" onPress={onRetry} /> : null}
      {children}
    </StatePanel>
  );
}

/** Nada para mostrar ainda (não é erro): diz por quê e qual o próximo passo. */
export function EmptyState({ title, message, icon = Inbox, testID = "empty-state", children }: { title: string; message?: string; icon?: LucideIcon; testID?: string; children?: ReactNode }) {
  return (
    <StatePanel icon={icon} tone="info" title={title} message={message} testID={testID}>
      {children}
    </StatePanel>
  );
}

const styles = StyleSheet.create({
  panel: { alignItems: "center", gap: spacing.sm, borderWidth: 1, borderRadius: radius.card, padding: spacing.lg },
  icon: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  copy: { alignItems: "center", gap: 4 },
  title: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  message: { fontSize: 15, lineHeight: 21, textAlign: "center" },
  actions: { alignSelf: "stretch", gap: spacing.sm, marginTop: spacing.xs },
});
