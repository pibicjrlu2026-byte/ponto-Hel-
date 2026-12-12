import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View, type AccessibilityProps } from "react-native";
import { formatDistance } from "@/shared/geo/geo";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { openInMapsAppAfterWarning } from "@/shared/maps/externalMaps";
import { ActionButton } from "@/shared/ui/ActionButton";
import { useActiveHelp } from "@/features/alerts/hooks/useActiveHelp";
import { CallButton } from "@/features/emergency/components/CallButton";
import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import { spacing, usePalette } from "@/shared/ui/theme";
import { formatDuration, isOffRoute, remainingSeconds } from "../domain/route";
import type { ActiveGuidance, Guidance } from "../hooks/useGuidance";

type Props = { guidance: ActiveGuidance; onStop: () => void; onRetry: () => void };
type Active = Extract<Guidance, { status: "active" }>;

function useTextStyles() {
  const palette = usePalette();
  return {
    big: [styles.big, { color: palette.text }],
    body: [styles.body, { color: palette.text }],
    muted: [styles.body, { color: palette.muted }],
    overline: [styles.overline, { color: palette.muted }],
  };
}

function Panel({ children, live }: { children: ReactNode; live?: AccessibilityProps["accessibilityLiveRegion"] }) {
  return (
    <View style={styles.panel} accessibilityLiveRegion={live}>
      {children}
    </View>
  );
}

function OpenElsewhere({ guidance }: { guidance: Active }) {
  const t = useTextStyles();
  const [error, setError] = useState<string | null>(null);
  const open = useGuardedAction(async () => {
    const result = await openInMapsAppAfterWarning(guidance.to);
    setError(result === "failed" ? "Nenhum app de mapas abriu neste celular. Siga a rota por aqui." : null);
  });
  return (
    <>
      <ActionButton label="Abrir em outro app" busy={open.isRunning} onPress={() => void open.trigger()} />
      {error ? <Text style={t.muted}>{error}</Text> : null}
    </>
  );
}

function ActiveRoute({ guidance, onStop }: { guidance: Active; onStop: () => void }) {
  const t = useTextStyles();
  const { route, progress, to } = guidance;
  const left = `${formatDistance(progress.remainingM)} · ${formatDuration(remainingSeconds(route, progress.remainingM))}`;
  return (
    <Panel>
      <Text style={t.overline} accessibilityLiveRegion="polite">
        {progress.next ? `Em ${formatDistance(progress.toNextM)}` : "Siga pela linha"}
      </Text>
      <Text style={t.big}>{progress.next?.instruction ?? "Siga em direção ao ponto"}</Text>
      <Text style={t.muted}>
        Faltam {left} até {to.name}
      </Text>
      {route.approximate ? <Text style={t.muted}>Rota aproximada, sem o serviço de rotas. Prefira ruas movimentadas.</Text> : null}
      {isOffRoute(progress) ? <Text style={t.body}>Você saiu da rota. Recalculando…</Text> : null}
      <View style={styles.row}>
        <View style={styles.half}>
          <OpenElsewhere guidance={guidance} />
        </View>
        <View style={styles.half}>
          <ActionButton label="Encerrar rota" onPress={onStop} />
        </View>
      </View>
    </Panel>
  );
}

/** Painel do modo GPS: próxima instrução em destaque, quanto falta e saída. */
export function GuidanceCard({ guidance, onStop, onRetry }: Props) {
  const t = useTextStyles();

  if (guidance.status === "loading") {
    return (
      <Panel live="polite">
        <Text style={t.big}>Traçando a rota…</Text>
        <Text style={t.muted}>Até {guidance.to.name}</Text>
      </Panel>
    );
  }
  if (guidance.status === "error") {
    return (
      <Panel live="polite">
        <Text style={t.big}>{guidance.message}</Text>
        <ActionButton label="Tentar de novo" variant="primary" onPress={onRetry} />
        <ActionButton label="Voltar" onPress={onStop} />
      </Panel>
    );
  }
  if (guidance.progress.arrived) return <Arrived guidance={guidance} onStop={onStop} />;
  return <ActiveRoute guidance={guidance} onStop={onStop} />;
}

/** Chegou ao ponto: se o alerta foi para ele, a equipe já sabe; ela encerra quando estiver segura. */
function Arrived({ guidance, onStop }: { guidance: Guidance & { status: "active" }; onStop: () => void }) {
  const t = useTextStyles();
  const { help, finish, finishing } = useActiveHelp();
  const alerted = help?.pointId === guidance.to.id;
  return (
    <Panel live="assertive">
      <Text style={t.big}>Você chegou ao ponto de apoio</Text>
      <Text style={t.muted}>
        {guidance.to.name}.{" "}
        {alerted ? "A equipe foi avisada e está esperando você. Diga o código de segurança." : "Procure alguém da equipe e diga que precisa de acolhimento."}
      </Text>
      {alerted ? (
        <ActionButton testID="estou-segura" label="Estou em segurança (finalizar)" variant="primary" busy={finishing} busyLabel="Encerrando…" onPress={() => void finish().then(onStop)} />
      ) : (
        <ActionButton label="Encerrar rota" variant="primary" onPress={onStop} />
      )}
      <CallButton number={EMERGENCY_NUMBER} label={`Ligar ${EMERGENCY_NUMBER} (se precisar)`} message="A polícia atende emergências." variant="emergency" />
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.sm },
  overline: { fontSize: 15, fontWeight: "600" },
  big: { fontSize: 22, fontWeight: "700", lineHeight: 28 },
  body: { fontSize: 16, lineHeight: 22 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  half: { flexGrow: 1, flexBasis: 140 },
});
