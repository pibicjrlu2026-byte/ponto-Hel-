import { StyleSheet, Text, View } from "react-native";
import { radius, spacing, useBadgePalette } from "@/shared/ui/theme";
import { DEFAULT_TEXTS } from "../domain/badges";
import { HeloBadge } from "./HeloBadge";

type Props = { size?: number; caption?: string; locked?: boolean; title?: string };

/** Emblema mestre "Ponto de Acolhimento Certificado", com a faixa da versão embaixo. Cinza com cadeado até concluir. */
export function TrainingSeal({ size = 168, caption, locked = false, title = DEFAULT_TEXTS.sealTitle }: Props) {
  const b = useBadgePalette();
  const label = locked ? "Emblema bloqueado até concluir a formação" : `Emblema ${title}${caption ? `, ${caption}` : ""}`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.wrap}>
      <HeloBadge icon="master" size={size} locked={locked} />
      {caption ? (
        <View style={[styles.ribbon, { backgroundColor: locked ? b.locked.fill : b.master.fill, borderColor: locked ? b.locked.ring : b.master.accent, marginTop: -size * 0.08 }]}>
          <Text style={[styles.ribbonText, { color: locked ? b.locked.glyph : b.master.glyph }]}>{caption}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center" },
  ribbon: { borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  ribbonText: { fontSize: 14, fontWeight: "700", letterSpacing: 0.5 },
});
