import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import type { ReactNode } from "react";
import { Enter, Pulse } from "./motion";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { fontSize, radius, spacing, useDepth, usePalette } from "./theme";

type LoadingProps = {
  message?: string;
  detail?: string;
  action?: ReactNode;
  testID?: string;
  edges?: Edge[];
};

/** Estado de carregamento de tela inteira, sempre com contexto para a pessoa. */
export function LoadingScreen({ message = "Carregando sua conta…", detail, action, testID = "loading-screen", edges = ["top", "bottom", "left", "right"] }: LoadingProps) {
  const p = usePalette();
  const depth = useDepth();
  return (
    <SafeAreaView testID={testID} edges={edges} style={[styles.screen, { backgroundColor: p.background }]}>
      <Enter style={styles.enter}>
      <View style={[styles.panel, depth, { backgroundColor: p.surface, borderColor: p.border }]} accessibilityLiveRegion="polite">
        <ActivityIndicator color={p.primary} accessibilityLabel="Carregando" />
        <Text style={[styles.message, { color: p.text }]}>{message}</Text>
        {detail ? <Text style={[styles.detail, { color: p.muted }]}>{detail}</Text> : null}
        {action ? <View style={styles.action}>{action}</View> : null}
      </View>
      </Enter>
    </SafeAreaView>
  );
}

/** Placeholder leve para listas: mantém a geometria e evita flash de texto. */
export function SkeletonList({ rows = 3, testID = "skeleton-list" }: { rows?: number; testID?: string }) {
  const p = usePalette();
  return (
    <View testID={testID} accessibilityLabel="Carregando lista" accessibilityLiveRegion="polite" style={styles.skeletonList}>
      {Array.from({ length: rows }, (_, index) => (
        <Pulse key={index} style={[styles.skeletonRow, { backgroundColor: p.surface, borderColor: p.border }]}>
          <View style={[styles.skeletonLine, styles.skeletonTitle, { backgroundColor: p.surface2 }]} />
          <View style={[styles.skeletonLine, styles.skeletonBody, { backgroundColor: p.surface2 }]} />
          <View style={[styles.skeletonLine, styles.skeletonAction, { backgroundColor: p.surface2 }]} />
        </Pulse>
      ))}
    </View>
  );
}

export function SkeletonLine({ width = "70%", height = 16, testID }: { width?: `${number}%` | number; height?: number; testID?: string }) {
  const p = usePalette();
  return <View testID={testID} accessibilityLabel="Carregando conteúdo" style={[styles.skeletonLine, { width, height, backgroundColor: p.surface2 }]} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  enter: { width: "100%", alignItems: "center" },
  panel: { width: "100%", maxWidth: 420, alignItems: "center", gap: spacing.sm, padding: spacing.lg, borderWidth: 1, borderRadius: radius.card },
  message: { fontSize: fontSize.body, fontWeight: "700", textAlign: "center" },
  detail: { fontSize: 13, lineHeight: 19, textAlign: "center" },
  action: { width: "100%", marginTop: spacing.xs },
  skeletonList: { gap: spacing.sm },
  skeletonRow: { minHeight: 120, borderWidth: 1, borderRadius: radius.card, padding: spacing.md, gap: spacing.sm },
  skeletonLine: { borderRadius: radius.pill },
  skeletonTitle: { width: "62%", height: 18 },
  skeletonBody: { width: "88%", height: 14 },
  skeletonAction: { width: "38%", height: 32, marginTop: spacing.xs },
});
