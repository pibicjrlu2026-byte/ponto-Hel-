import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { MIN_TOUCH, radius, spacing, usePalette } from "@/shared/ui/theme";
import { DEFAULT_TEXTS, phaseBadge, type BadgeIcon, type ProtocolTexts } from "../domain/badges";
import type { Feedback } from "../domain/flow";
import type { TrainingModule, TrainingQuestion } from "../domain/types";
import { HeloBadge } from "./HeloBadge";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Topo da formação: fechar, barra de progresso e pontos. */
export function GameHeader({ progress, xp, onClose }: { progress: number | null; xp: number; onClose: () => void }) {
  const p = usePalette();
  const width = useRef(new Animated.Value(progress ?? 0)).current;
  useEffect(() => {
    Animated.timing(width, { toValue: progress ?? 0, duration: 350, useNativeDriver: false }).start();
  }, [progress, width]);
  const percent = Math.round((progress ?? 0) * 100);
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Fechar a formação" onPress={onClose} hitSlop={8} style={styles.close}>
        <Text style={[styles.closeText, { color: p.muted }]}>✕</Text>
      </Pressable>
      {progress === null ? (
        <View style={styles.flex} />
      ) : (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Progresso da formação"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
          style={[styles.track, { backgroundColor: p.surface, borderColor: p.border }]}
        >
          <Animated.View
            style={[styles.fill, { backgroundColor: p.primary, width: width.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }]}
          />
        </View>
      )}
      <View accessible accessibilityLabel={`${xp} pontos`} style={[styles.xp, { backgroundColor: p.primarySurface }]}>
        <Text style={[styles.xpText, { color: p.primary }]}>★ {xp}</Text>
      </View>
    </View>
  );
}

/** Lição curta: um tópico por linha. */
export function LessonCard({ module, number, total }: { module: TrainingModule; number: number; total: number }) {
  const p = usePalette();
  const badge = phaseBadge(module);
  return (
    <View style={styles.block}>
      <View style={styles.lessonHead}>
        <HeloBadge icon={badge.icon} size={64} />
        <View style={styles.flex}>
          <Text style={[styles.kicker, { color: p.primary }]}>
            FASE {number} DE {total}
          </Text>
          <Text accessibilityRole="header" style={[styles.big, { color: p.text }]}>
            {module.title}
          </Text>
        </View>
      </View>
      {badge.motto ? <Text style={[styles.motto, { color: p.muted }]}>{badge.motto}</Text> : null}
      <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
        {module.content.map((line, i) => (
          <View key={i} style={styles.point}>
            <View style={[styles.bullet, { backgroundColor: p.primary }]}>
              <Text style={[styles.bulletText, { color: p.onPrimary }]}>{i + 1}</Text>
            </View>
            <Text style={[styles.pointText, { color: p.text }]}>{line}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

type OptionTone = "idle" | "selected" | "right" | "wrong" | "dim";

function toneFor(i: number, selected: number | null, feedback: Feedback | null): OptionTone {
  if (!feedback) return selected === i ? "selected" : "idle";
  if (feedback.answer === i) return "right";
  if (selected === i) return feedback.correct === false ? "wrong" : feedback.correct === null ? "selected" : "right";
  return "dim";
}

/** Pergunta com alternativas grandes; depois da correção, verde na certa e vermelho na errada. */
export function QuestionView({
  question,
  retry,
  selected,
  feedback,
  onChoose,
}: {
  question: TrainingQuestion;
  retry: boolean;
  selected: number | null;
  feedback: Feedback | null;
  onChoose: (i: number) => void;
}) {
  const p = usePalette();
  const colors: Record<OptionTone, { bg: string; border: string; text: string; chip: string; chipText: string }> = {
    idle: { bg: p.background, border: p.border, text: p.text, chip: p.surface, chipText: p.muted },
    selected: { bg: p.primarySurface, border: p.primary, text: p.text, chip: p.primary, chipText: p.onPrimary },
    right: { bg: p.successSurface, border: p.successBorder, text: p.text, chip: p.success, chipText: p.onSuccess },
    wrong: { bg: p.dangerSurface, border: p.dangerBorder, text: p.text, chip: p.danger, chipText: p.background },
    dim: { bg: p.background, border: p.border, text: p.muted, chip: p.surface, chipText: p.muted },
  };
  return (
    <View style={styles.block}>
      <Text style={[styles.kicker, { color: retry ? p.danger : p.primary }]}>{retry ? "TENTE DE NOVO" : "PERGUNTA"}</Text>
      <Text accessibilityRole="header" style={[styles.big, { color: p.text }]}>
        {question.prompt}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={question.prompt} style={styles.options}>
        {question.options.map((option, i) => {
          const tone = toneFor(i, selected, feedback);
          const c = colors[tone];
          return (
            <Pressable
              key={i}
              testID={`training-option-${question.id}-${i}`}
              accessibilityRole="radio"
              accessibilityLabel={option}
              accessibilityState={{ checked: selected === i, disabled: feedback !== null }}
              disabled={feedback !== null}
              onPress={() => onChoose(i)}
              style={({ pressed }) => [styles.option, { backgroundColor: c.bg, borderColor: c.border, opacity: pressed ? 0.85 : 1 }]}
            >
              <View style={[styles.chip, { backgroundColor: c.chip }]}>
                <Text style={[styles.chipText, { color: c.chipText }]}>{tone === "right" ? "✓" : tone === "wrong" ? "✕" : LETTERS[i]}</Text>
              </View>
              <Text style={[styles.optionText, { color: c.text }]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Barra de baixo: "Verificar" e, depois da correção, o resultado e "Continuar". */
export function BottomBar({
  mode,
  feedback,
  streak,
  rightAnswer,
  canCheck,
  busy,
  last,
  earned,
  texts = DEFAULT_TEXTS,
  onCheck,
  onNext,
}: {
  mode: "lesson" | "question";
  feedback: Feedback | null;
  streak: number;
  rightAnswer: string | null;
  canCheck: boolean;
  busy: boolean;
  last: boolean;
  /** Medalha que esta resposta acabou de liberar (fim da lição). */
  earned?: { icon: BadgeIcon; title: string } | null;
  /** Textos da correção, do protocolo. */
  texts?: ProtocolTexts;
  onCheck: () => void;
  onNext: () => void;
}) {
  const p = usePalette();
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    slide.setValue(feedback ? 24 : 0);
    if (feedback) Animated.spring(slide, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 8 }).start();
  }, [feedback, slide]);

  const nextLabel = last ? "Concluir" : "Continuar";
  if (mode === "lesson") {
    return (
      <View style={[styles.bar, { borderTopColor: p.border, backgroundColor: p.background }]}>
        <ActionButton testID="training-continue" label="Entendi" variant="primary" onPress={onNext} />
      </View>
    );
  }
  if (!feedback) {
    return (
      <View style={[styles.bar, { borderTopColor: p.border, backgroundColor: p.background }]}>
        <ActionButton testID="training-check" label="Verificar" busy={busy} busyLabel="Verificando…" variant="primary" disabled={!canCheck} onPress={onCheck} />
      </View>
    );
  }
  const tone = feedback.correct === true ? "right" : feedback.correct === false ? "wrong" : "neutral";
  const bg = tone === "right" ? p.successSurface : tone === "wrong" ? p.dangerSurface : p.surface;
  const ink = tone === "right" ? p.success : tone === "wrong" ? p.danger : p.text;
  const title = tone === "right" ? `${texts.right} +10 ★` : tone === "wrong" ? texts.wrong : "Resposta registrada";
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[styles.bar, styles.feedback, { backgroundColor: bg, borderTopColor: ink, transform: [{ translateY: slide }] }]}
    >
      <Text testID="training-feedback" style={[styles.feedbackTitle, { color: ink }]}>
        {title}
      </Text>
      {tone === "right" ? (
        <Text style={[styles.feedbackText, { color: p.text }]}>
          {texts.rightDetail}
          {streak >= 2 ? ` ${streak} seguidas 🔥` : ""}
        </Text>
      ) : null}
      {tone === "wrong" ? <Text style={[styles.feedbackText, { color: p.text }]}>{texts.wrongDetail}</Text> : null}
      {tone === "wrong" && rightAnswer ? <Text style={[styles.feedbackText, { color: p.text }]}>Certa: {rightAnswer}</Text> : null}
      {earned && tone !== "wrong" ? (
        <View testID="training-badge-earned" accessible accessibilityLabel={`Emblema conquistado: ${earned.title}`} style={styles.earned}>
          <HeloBadge icon={earned.icon} size={40} />
          <Text style={[styles.earnedText, { color: p.text }]}>Emblema conquistado: {earned.title}</Text>
        </View>
      ) : null}
      {tone === "neutral" ? <Text style={[styles.feedbackText, { color: p.text }]}>Sem conexão: a correção sai no fim.</Text> : null}
      <ActionButton testID="training-continue" label={nextLabel} busy={busy} busyLabel="Enviando…" variant="primary" onPress={onNext} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  close: { width: MIN_TOUCH - 8, height: MIN_TOUCH - 8, alignItems: "center", justifyContent: "center" },
  closeText: { fontSize: 22, fontWeight: "600" },
  track: { flex: 1, height: 14, borderRadius: radius.pill, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth },
  fill: { height: "100%", borderRadius: radius.pill },
  xp: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  xpText: { fontSize: 15, fontWeight: "800" },
  block: { gap: spacing.md },
  lessonHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  motto: { fontSize: 17, fontStyle: "italic", lineHeight: 24 },
  earned: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.xs },
  earnedText: { flex: 1, fontSize: 16, fontWeight: "700" },
  kicker: { fontSize: 13, fontWeight: "800", letterSpacing: 1.2 },
  big: { fontSize: 24, fontWeight: "800", lineHeight: 31 },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.md },
  point: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  bullet: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", marginTop: 1 },
  bulletText: { fontSize: 14, fontWeight: "800" },
  pointText: { flex: 1, fontSize: 17, lineHeight: 25 },
  options: { gap: spacing.sm },
  option: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: MIN_TOUCH + 8, borderWidth: 2, borderRadius: radius.md, padding: 12 },
  chip: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  chipText: { fontSize: 15, fontWeight: "800" },
  optionText: { flex: 1, fontSize: 17, lineHeight: 23, fontWeight: "600" },
  bar: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, gap: spacing.xs },
  feedback: { borderTopWidth: 3 },
  feedbackTitle: { fontSize: 22, fontWeight: "800" },
  feedbackText: { fontSize: 16, lineHeight: 22, marginBottom: spacing.xs },
});
