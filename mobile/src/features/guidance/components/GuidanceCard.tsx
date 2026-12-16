import { ArrowUp, CornerUpLeft, CornerUpRight } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View, type AccessibilityProps } from "react-native";
import { formatDistance } from "@/shared/geo/geo";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { openInMapsAppAfterWarning } from "@/shared/maps/externalMaps";
import { ActionButton } from "@/shared/ui/ActionButton";
import { useActiveHelp } from "@/features/alerts/hooks/useActiveHelp";
import { TextLink } from "@/shared/ui/TextLink";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { formatDuration, isOffRoute, remainingSeconds } from "../domain/route";
import type { ActiveGuidance, Guidance } from "../hooks/useGuidance";

type Props = { guidance: ActiveGuidance; onStop: () => void; onRetry: () => void };
type Active = Extract<Guidance, { status: "active" }>;

function useTextStyles() {
  const palette = usePalette();
  return {
    big: [styles.big, { color: palette.text }],
    instruction: [styles.instruction, { color: palette.text }],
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
      <TextLink testID="rota-outro-app" label={open.isRunning ? "Abrindo…" : "Abrir em outro app"} onPress={() => void open.trigger()} />
      {error ? <Text style={t.muted}>{error}</Text> : null}
    </>
  );
}

/** A seta repete a instrução, para ser lida de relance. */
function arrowFor(instruction: string | undefined) {
  const text = instruction?.toLowerCase() ?? "";
  return text.includes("esquerda") ? CornerUpLeft : text.includes("direita") ? CornerUpRight : ArrowUp;
}

function ActiveRoute({ guidance, onStop }: { guidance: Active; onStop: () => void }) {
  const t = useTextStyles();
  const p = usePalette();
  const { route, progress, to } = guidance;
  const Arrow = arrowFor(progress.next?.instruction);
  const left = `${formatDistance(progress.remainingM)} · ${formatDuration(remainingSeconds(route, progress.remainingM))}`;
  return (
    <Panel>
      <View style={styles.step}>
        <View style={[styles.arrow, { backgroundColor: p.primarySurface }]}>
          <Arrow size={26} color={p.primary} strokeWidth={2.5} />
        </View>
        <View style={styles.copy}>
          <Text style={t.overline} accessibilityLiveRegion="polite">
            {progress.next ? `Em ${formatDistance(progress.toNextM)}` : "Siga pela linha"}
          </Text>
          <Text style={t.instruction}>{progress.next?.instruction ?? "Siga em direção ao ponto"}</Text>
        </View>
      </View>
      <Text style={t.muted}>
        Faltam {left} até {to.name}
      </Text>
      {route.approximate ? <Text style={t.muted}>Rota aproximada, sem o serviço de rotas. Prefira ruas movimentadas.</Text> : null}
      {isOffRoute(progress) ? <Text style={t.body}>Você saiu da rota. Recalculando…</Text> : null}
      <View style={styles.row}>
        <OpenElsewhere guidance={guidance} />
        <TextLink testID="encerrar-rota" label="Encerrar rota" onPress={onStop} />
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
      <Text style={t.big}>Você chegou ao ponto de acolhimento</Text>
      <Text style={t.muted}>
        {guidance.to.name}.{" "}
        {alerted ? "A equipe foi avisada e está esperando você. Diga o código de segurança." : "Procure alguém da equipe e diga que precisa de acolhimento."}
      </Text>
      {alerted ? (
        <ActionButton testID="estou-segura" label="Estou em segurança (finalizar)" variant="primary" busy={finishing} busyLabel="Encerrando…" onPress={() => void finish().then(onStop)} />
      ) : (
        <ActionButton label="Encerrar rota" variant="primary" onPress={onStop} />
      )}
      {/* O 190 fica no botão vermelho fixo do mapa: um só, sem repetir aqui. */}
    </Panel>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.xs },
  overline: { fontSize: 15, fontWeight: "600" },
  big: { fontSize: 22, fontWeight: "700", lineHeight: 28 },
  body: { fontSize: 16, lineHeight: 22 },
  step: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  arrow: { width: 48, height: 48, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, gap: 2 },
  instruction: { fontSize: 18, fontWeight: "700", lineHeight: 23 },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: spacing.md },
});
