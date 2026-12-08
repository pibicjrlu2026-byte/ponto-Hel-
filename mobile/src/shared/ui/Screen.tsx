import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fontSize, MIN_TOUCH, radius, spacing, usePalette } from "./theme";

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  const palette = usePalette();
  return (
    <SafeAreaView edges={["bottom", "left", "right"]} style={[styles.safe, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
          {title}
        </Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  const palette = usePalette();
  return <Text style={[styles.body, { color: muted ? palette.muted : palette.text }]}>{children}</Text>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const palette = usePalette();
  return (
    <Text accessibilityRole="header" style={[styles.section, { color: palette.muted }]}>
      {children}
    </Text>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  const palette = usePalette();
  return children ? (
    <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.body, { color: palette.danger }]}>
      {children}
    </Text>
  ) : null;
}

/** Campo com rótulo visível, que também é o nome acessível (issue #72). */
export function Field({ label, ...props }: Omit<TextInputProps, "accessibilityLabel"> & { label: string }) {
  const palette = usePalette();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={palette.muted}
        style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
        {...props}
      />
    </View>
  );
}

/** Cartão neutro para agrupar um item de lista. */
export function Card({ children, highlighted = false }: { children: ReactNode; highlighted?: boolean }) {
  const palette = usePalette();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: highlighted ? palette.primarySurface : palette.surface, borderColor: highlighted ? palette.primary : palette.border },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  title: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3, marginBottom: spacing.xs },
  section: { fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginTop: spacing.md },
  body: { fontSize: fontSize.body, lineHeight: 23 },
  field: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: "700" },
  input: { minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, fontSize: fontSize.input },
  card: { borderWidth: 1, borderRadius: radius.card, padding: spacing.md, gap: spacing.sm, overflow: "hidden" },
});
