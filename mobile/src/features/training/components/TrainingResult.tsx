import { useEffect, useMemo, useRef } from "react";
import { Animated, Dimensions, Easing, StyleSheet, Text, View } from "react-native";
import { useReduceMotion } from "@/shared/hooks/useReduceMotion";
import { ActionButton } from "@/shared/ui/ActionButton";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { protocolTexts } from "../domain/badges";
import { modulesToReview, type FirstTry } from "../domain/flow";
import { formatDayMonth } from "../domain/statusText";
import type { SubmitResult, TrainingProtocol } from "../domain/types";
import { PhaseBadgeRow } from "./PhaseBadgeRow";
import { TrainingSeal } from "./TrainingSeal";

type Props = {
  protocol: TrainingProtocol;
  result: SubmitResult;
  xp: number;
  bestStreak: number;
  /** Acertos de primeira (null: nada para mostrar). */
  firstTry: FirstTry | null;
  /** Medalhas de fase conquistadas nesta rodada. */
  earned?: boolean[];
  onRetry: () => void;
  onDone: () => void;
};

const CONFETTI = 22;

/** Confete simples com Animated (sem biblioteca nativa). */
function Confetti() {
  const p = usePalette();
  const { width, height } = Dimensions.get("window");
  const colors = [p.primary, p.success, p.location, "#F4B400", p.danger];
  const pieces = useMemo(
    () =>
      Array.from({ length: CONFETTI }, (_, i) => ({
        x: ((i * 37) % 100) / 100,
        delay: (i % 7) * 90,
        spin: i % 2 ? 1 : -1,
        size: 8 + (i % 3) * 3,
        color: colors[i % colors.length],
        fall: new Animated.Value(0),
      })),
    [],
  );
  useEffect(() => {
    Animated.stagger(
      40,
      pieces.map((c) => Animated.timing(c.fall, { toValue: 1, duration: 2200, delay: c.delay, easing: Easing.out(Easing.quad), useNativeDriver: true })),
    ).start();
  }, [pieces]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
      {pieces.map((c, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: c.x * width,
            top: -20,
            width: c.size,
            height: c.size * 1.6,
            borderRadius: 2,
            backgroundColor: c.color,
            opacity: c.fall.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: c.fall.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.75] }) },
              { rotate: c.fall.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${c.spin * 540}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const p = usePalette();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={[styles.stat, { backgroundColor: p.surface, borderColor: p.border }]}>
      <Text style={[styles.statValue, { color: p.primary }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: p.muted }]}>{label}</Text>
    </View>
  );
}

function Passed({ protocol, result, xp, bestStreak, firstTry, onDone }: Omit<Props, "onRetry" | "earned">) {
  const p = usePalette();
  const reduce = useReduceMotion();
  const pop = useRef(new Animated.Value(reduce ? 1 : 0.3)).current;
  useEffect(() => {
    if (!reduce) Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }).start();
  }, [pop, reduce]);
  const texts = protocolTexts(protocol);
  const date = result.training ? formatDayMonth(result.training.completedAt) : null;
  return (
    <View testID="training-result" style={styles.center} accessibilityLiveRegion="polite">
      {reduce ? null : <Confetti />}
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <TrainingSeal size={184} title={texts.sealTitle} caption={`v${protocol.version}${date ? ` · ${date}` : ""}`} />
      </Animated.View>
      <Text accessibilityRole="header" style={[styles.hero, { color: p.text }]}>
        {texts.sealMotto}
      </Text>
      <Text style={[styles.sub, { color: p.muted }]}>{texts.passed}</Text>
      {result.alreadyCompleted ? (
        <Text style={[styles.sub, { color: p.muted }]}>Você já tinha concluído esta versão. A nota registrada continua a mesma.</Text>
      ) : null}
      {result.remaining?.length ? <Text testID="training-remaining" style={[styles.sub, { color: p.text }]}>{`Para o ponto ficar em dia, falta: ${result.remaining.join(", ")}.`}</Text> : null}
      <PhaseBadgeRow modules={protocol.modules} earned={protocol.modules.map(() => true)} size={40} />
      <View style={styles.stats}>
        <Stat value={`${result.score}%`} label={result.alreadyCompleted ? "Nota registrada" : "Nota"} />
        {firstTry ? <Stat value={`${firstTry.correct}/${firstTry.total}`} label="De primeira" /> : null}
        <Stat value={`★ ${xp}`} label={bestStreak >= 2 ? `${bestStreak} seguidas` : "Pontos"} />
      </View>
      <View style={styles.full}>
        <ActionButton testID="training-done" label={result.remaining?.length ? "Ver o que falta" : "Concluir"} variant="primary" onPress={onDone} />
      </View>
    </View>
  );
}

function Failed({ protocol, result, earned, onRetry, onDone }: Omit<Props, "xp" | "bestStreak" | "firstTry">) {
  const p = usePalette();
  const review = modulesToReview(protocol, result);
  return (
    <View testID="training-result" style={styles.center} accessibilityLiveRegion="polite">
      <View style={[styles.ring, { borderColor: p.dangerBorder, backgroundColor: p.dangerSurface }]}>
        <Text style={[styles.ringValue, { color: p.danger }]}>{result.score}%</Text>
        <Text style={[styles.statLabel, { color: p.text }]}>meta {result.threshold}%</Text>
      </View>
      <Text accessibilityRole="header" style={[styles.hero, { color: p.text }]}>
        Quase lá!
      </Text>
      <Text style={[styles.sub, { color: p.muted }]}>{protocolTexts(protocol).failed}</Text>
      {review.length ? <Text style={[styles.sub, { color: p.text }]}>Reveja: {review.join(", ")}.</Text> : null}
      {earned ? <PhaseBadgeRow modules={protocol.modules} earned={earned} size={40} /> : null}
      <View style={styles.full}>
        <ActionButton testID="training-retry" label="Tentar de novo" variant="primary" onPress={onRetry} />
        <ActionButton label="Fazer depois" onPress={onDone} />
      </View>
    </View>
  );
}

/** Fim da formação: comemoração com o selo ou "quase lá" com a nota. */
export function TrainingResult(props: Props) {
  return props.result.passed ? <Passed {...props} /> : <Failed {...props} />;
}

const styles = StyleSheet.create({
  center: { alignItems: "center", gap: spacing.md, paddingTop: spacing.lg },
  hero: { fontSize: 30, fontWeight: "800", textAlign: "center", marginTop: spacing.sm },
  sub: { fontSize: 17, textAlign: "center", lineHeight: 24 },
  stats: { flexDirection: "row", gap: spacing.sm, alignSelf: "stretch" },
  stat: { flex: 1, borderWidth: 1, borderRadius: radius.lg, paddingVertical: spacing.md, alignItems: "center", gap: 2 },
  statValue: { fontSize: 22, fontWeight: "800" },
  statLabel: { fontSize: 13, fontWeight: "600" },
  full: { alignSelf: "stretch", gap: spacing.sm, marginTop: spacing.sm },
  ring: { width: 150, height: 150, borderRadius: 75, borderWidth: 6, alignItems: "center", justifyContent: "center" },
  ringValue: { fontSize: 38, fontWeight: "800" },
});
