import { StyleSheet, Text, View } from "react-native";
import { formatDistance } from "@/domain/geo";
import { formatDuration, remainingSeconds } from "@/domain/route";
import { openInMapsApp } from "@/services/navigation";
import type { Guidance } from "@/ui/hooks/useGuidance";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { usePalette } from "@/ui/theme";
import { ActionButton } from "./ActionButton";
import { useState } from "react";

type Props = { guidance: Exclude<Guidance, { status: "idle" }>; onStop: () => void; onRetry: () => void };

/** Painel do modo GPS: próxima instrução em destaque, quanto falta e saída. */
export function GuidanceCard({ guidance, onStop, onRetry }: Props) {
  const palette = usePalette();
  const [externalError, setExternalError] = useState<string | null>(null);
  const openExternal = useGuardedAction(async () => {
    const ok = await openInMapsApp(guidance.to, guidance.to.name);
    setExternalError(ok ? null : "Nenhum app de mapas abriu neste celular. Siga a rota por aqui.");
  });

  const card = [styles.card, { backgroundColor: palette.surface, borderColor: palette.border }];
  const big = [styles.big, { color: palette.text }];
  const muted = [styles.body, { color: palette.muted }];

  if (guidance.status === "loading") {
    return (
      <View style={card} accessibilityLiveRegion="polite">
        <Text style={big}>Traçando a rota…</Text>
        <Text style={muted}>Até {guidance.to.name}</Text>
      </View>
    );
  }
  if (guidance.status === "error") {
    return (
      <View style={card}>
        <Text style={big}>{guidance.message}</Text>
        <ActionButton label="Tentar de novo" background={palette.primary} color={palette.onPrimary} onPress={onRetry} />
        <ActionButton label="Voltar" background={palette.surface} color={palette.text} onPress={onStop} />
      </View>
    );
  }

  const { route, progress, to } = guidance;
  if (progress.arrived) {
    return (
      <View style={card} accessibilityLiveRegion="assertive">
        <Text style={big}>Você chegou</Text>
        <Text style={muted}>{to.name}. Procure alguém da equipe e diga que precisa de acolhimento.</Text>
        <ActionButton label="Encerrar rota" background={palette.primary} color={palette.onPrimary} onPress={onStop} />
      </View>
    );
  }

  const left = `${formatDistance(progress.remainingM)} · ${formatDuration(remainingSeconds(route, progress.remainingM))}`;
  return (
    <View style={card}>
      <Text style={[styles.overline, { color: palette.muted }]} accessibilityLiveRegion="polite">
        {progress.next ? `Em ${formatDistance(progress.toNextM)}` : "Siga pela linha"}
      </Text>
      <Text style={big}>{progress.next?.instruction ?? "Siga em direção ao ponto"}</Text>
      <Text style={muted}>Faltam {left} até {to.name}</Text>
      {route.approximate ? (
        <Text style={muted}>Rota aproximada (sem conexão com o serviço de rotas). Prefira ruas movimentadas.</Text>
      ) : null}
      {progress.offRouteM > 40 ? <Text style={[styles.body, { color: palette.text }]}>Você saiu da rota. Recalculando…</Text> : null}
      <View style={styles.row}>
        <View style={styles.half}>
          <ActionButton label="Abrir em outro app" busy={openExternal.isRunning} background={palette.surface} color={palette.text} onPress={() => void openExternal.trigger()} />
        </View>
        <View style={styles.half}>
          <ActionButton label="Encerrar rota" background={palette.surface} color={palette.text} onPress={onStop} />
        </View>
      </View>
      {externalError ? <Text style={muted}>{externalError}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, padding: 16, gap: 8 },
  overline: { fontSize: 15, fontWeight: "600" },
  big: { fontSize: 22, fontWeight: "700", lineHeight: 28 },
  body: { fontSize: 16, lineHeight: 22 },
  row: { flexDirection: "row", gap: 8 },
  half: { flex: 1 },
});
