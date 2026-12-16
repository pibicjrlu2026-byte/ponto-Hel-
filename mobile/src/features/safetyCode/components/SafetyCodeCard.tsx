import { Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { spacing, radius, usePalette } from "@/shared/ui/theme";
import { displayCode, formatCountdown, spokenCode, spokenCountdown } from "../domain/safetyCode";
import { useSafetyCode } from "../hooks/useSafetyCode";

type Props = {
  pointId: string;
  /** Texto quando a conta perde o acesso (ex.: alerta encerrado). */
  unavailableText?: string;
};

const HINT = "Quem pediu ajuda vai dizer este código. Confira antes de acolher.";

/** Para a equipe do ponto conferir: código de segurança com a contagem até a troca (issue #106). */
export function SafetyCodeCard({ pointId, unavailableText }: Props) {
  const palette = usePalette();
  const state = useSafetyCode(pointId);

  if (state.status === "unavailable") return unavailableText ? <Text style={[styles.hint, { color: palette.muted }]}>{unavailableText}</Text> : null;

  return (
    <View style={[styles.box, { backgroundColor: palette.background, borderColor: palette.primary }]}>
      <Text style={[styles.label, { color: palette.muted }]}>Código de segurança</Text>
      {state.status === "ready" ? (
        <>
          <Text
            style={[styles.code, { color: palette.text }]}
            accessibilityLabel={`Código de segurança: ${spokenCode(state.view.code)}`}
            accessibilityLiveRegion="polite"
          >
            {displayCode(state.view.code)}
          </Text>
          <Text style={[styles.hint, { color: palette.muted }]} accessibilityLabel={spokenCountdown(state.view.secondsLeft)}>
            Muda em {formatCountdown(state.view.secondsLeft)}
          </Text>
          {state.view.previousCode ? (
            <Text style={[styles.hint, { color: palette.text }]} accessibilityLabel={`O código anterior, ${spokenCode(state.view.previousCode)}, ainda vale por alguns minutos`}>
              O anterior ({displayCode(state.view.previousCode)}) ainda vale por alguns minutos.
            </Text>
          ) : null}
          <Text style={[styles.hint, { color: palette.muted }]}>{HINT}</Text>
        </>
      ) : (
        <Text style={[styles.hint, { color: palette.muted }]} accessibilityLiveRegion="polite">
          {state.status === "loading" ? "Buscando o código…" : "Sem conexão para buscar o código. Tentando de novo…"}
        </Text>
      )}
    </View>
  );
}

/**
 * O mesmo código numa faixa, para quem pediu ajuda: cabe inteiro no painel do
 * mapa. O olho esconde os números se alguém estiver olhando a tela.
 */
export function SafetyCodeStrip({ pointId, unavailableText }: { pointId: string; unavailableText: string }) {
  const p = usePalette();
  const state = useSafetyCode(pointId);
  const [hidden, setHidden] = useState(false);
  if (state.status === "unavailable") return <Text style={[styles.hint, { color: p.muted }]}>{unavailableText}</Text>;
  const ready = state.status === "ready" ? state.view : null;
  const Icon = hidden ? Eye : EyeOff;
  return (
    <View testID="codigo-seguranca" style={[styles.strip, { backgroundColor: p.surface, borderColor: p.border }]}>
      <View style={styles.stripCopy}>
        <Text style={[styles.stripTitle, { color: p.text }]}>Diga ao chegar</Text>
        <Text style={[styles.stripHint, { color: p.muted }]} accessibilityLabel={ready ? spokenCountdown(ready.secondsLeft) : undefined} accessibilityLiveRegion={ready ? "none" : "polite"}>
          {ready ? `Muda em ${formatCountdown(ready.secondsLeft)}` : state.status === "loading" ? "Buscando o código…" : "Sem conexão. Tentando de novo…"}
        </Text>
      </View>
      {ready ? (
        <>
          <Text
            numberOfLines={1}
            style={[styles.stripCode, { color: p.primary }]}
            accessibilityLabel={hidden ? "Código escondido" : `Código de segurança: ${spokenCode(ready.code)}`}
            accessibilityLiveRegion="polite"
          >
            {hidden ? "•• ••" : displayCode(ready.code)}
          </Text>
          <Pressable testID="esconder-codigo" accessibilityRole="button" accessibilityLabel={hidden ? "Mostrar código" : "Esconder código"} hitSlop={6} onPress={() => setHidden((h) => !h)} style={styles.eye}>
            <Icon size={20} color={p.muted} />
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: "row", alignItems: "center", gap: spacing.xs, borderWidth: 1, borderRadius: radius.md, paddingLeft: spacing.sm + 2, paddingVertical: spacing.xs },
  stripCopy: { flex: 1, gap: 1 },
  stripTitle: { fontSize: 14, lineHeight: 18, fontWeight: "700" },
  stripHint: { fontSize: 13, lineHeight: 18 },
  stripCode: { fontSize: 28, fontWeight: "800", letterSpacing: 2, fontVariant: ["tabular-nums"] },
  eye: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  box: { borderWidth: 2, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  label: { fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  code: { fontSize: 40, fontWeight: "800", letterSpacing: 6, fontVariant: ["tabular-nums"] },
  hint: { fontSize: 15, lineHeight: 21 },
});
