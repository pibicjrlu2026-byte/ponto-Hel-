import { StyleSheet, Text, View } from "react-native";
import { usePalette } from "@/shared/ui/theme";

type Props = { size?: number; caption?: string; locked?: boolean };

/** Selo de ponto formado: círculo com ✓ e faixa embaixo. Apagado enquanto não conclui. */
export function TrainingSeal({ size = 168, caption, locked = false }: Props) {
  const p = usePalette();
  const ring = locked ? p.border : p.primary;
  const fill = locked ? p.surface : p.primary;
  const ink = locked ? p.muted : p.onPrimary;
  const inner = size * 0.76;
  return (
    <View
      accessible
      accessibilityLabel={locked ? "Selo bloqueado até concluir a formação" : `Selo de formação${caption ? `, ${caption}` : ""}`}
      style={styles.wrap}
    >
      <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, borderColor: ring, backgroundColor: p.primarySurface }]}>
        <View style={[styles.circle, { width: inner, height: inner, borderRadius: inner / 2, backgroundColor: fill, borderColor: locked ? p.border : p.primarySurface }]}>
          <Text style={[styles.stars, { color: ink, fontSize: size * 0.08 }]}>★ ★ ★</Text>
          <Text style={[styles.check, { color: ink, fontSize: size * 0.3, lineHeight: size * 0.36 }]}>{locked ? "?" : "✓"}</Text>
          <Text style={[styles.word, { color: ink, fontSize: size * 0.075 }]}>FORMAÇÃO</Text>
        </View>
      </View>
      {caption ? (
        <View style={[styles.ribbon, { backgroundColor: locked ? p.surface : p.primary, borderColor: ring, marginTop: -size * 0.1 }]}>
          <Text style={[styles.ribbonText, { color: locked ? p.muted : p.onPrimary }]}>{caption}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center" },
  circle: { alignItems: "center", justifyContent: "center", borderWidth: 4 },
  stars: { fontWeight: "700", letterSpacing: 2 },
  check: { fontWeight: "800" },
  word: { fontWeight: "800", letterSpacing: 2 },
  ribbon: { borderWidth: 2, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6 },
  ribbonText: { fontSize: 14, fontWeight: "700", letterSpacing: 0.5 },
});
