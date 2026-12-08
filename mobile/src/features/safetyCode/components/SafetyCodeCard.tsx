import { StyleSheet, Text, View } from "react-native";
import { spacing, radius, usePalette } from "@/shared/ui/theme";
import { displayCode, formatCountdown, spokenCode, spokenCountdown } from "../domain/safetyCode";
import { useSafetyCode } from "../hooks/useSafetyCode";

type Props = {
  pointId: string;
  /** "vitima": quem pediu ajuda diz o código; "ponto": a equipe confere. */
  audience: "vitima" | "ponto";
  /** Texto quando a conta perde o acesso (ex.: alerta encerrado). */
  unavailableText?: string;
};

const HINT = {
  vitima: "Diga este código à equipe do ponto. Ele confirma que você veio pelo Ponto Helô.",
  ponto: "Quem pediu ajuda vai dizer este código. Confira antes de acolher.",
} as const;

/** Código de segurança do ponto com a contagem até a troca (issue #106). */
export function SafetyCodeCard({ pointId, audience, unavailableText }: Props) {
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
          {audience === "ponto" && state.view.previousCode ? (
            <Text style={[styles.hint, { color: palette.text }]} accessibilityLabel={`O código anterior, ${spokenCode(state.view.previousCode)}, ainda vale por alguns minutos`}>
              O anterior ({displayCode(state.view.previousCode)}) ainda vale por alguns minutos.
            </Text>
          ) : null}
          <Text style={[styles.hint, { color: palette.muted }]}>{HINT[audience]}</Text>
        </>
      ) : (
        <Text style={[styles.hint, { color: palette.muted }]} accessibilityLiveRegion="polite">
          {state.status === "loading" ? "Buscando o código…" : "Sem conexão para buscar o código. Tentando de novo…"}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 2, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  label: { fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  code: { fontSize: 40, fontWeight: "800", letterSpacing: 6, fontVariant: ["tabular-nums"] },
  hint: { fontSize: 15, lineHeight: 21 },
});
