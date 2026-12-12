import { ArrowUpRight, Calculator } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { noSelect } from "@/shared/ui/noSelect";
import { calculatorPalette as c, MIN_TOUCH } from "@/shared/ui/theme";
import { prettyCode } from "../domain/disguiseCode";
import { DISGUISE_LESSONS, RESTART_HOLD_SECONDS, SETUP_PHASES } from "../domain/disguiseHelp";
import { ClearGlyph } from "./ClearGlyph";
import { PhaseDots } from "./PhaseDots";

/**
 * Na lição o círculo enche um pouco antes dos 3 s da calculadora: ensina o
 * gesto sem cansar (e cabe no toque longo do teste no emulador, de 3 s).
 */
export const LESSON_HOLD_MS = RESTART_HOLD_SECONDS * 1000 - 500;
const HOLD_MS = LESSON_HOLD_MS;
/** Tempo para ler o "Isso!" antes da próxima fase. */
export const LESSON_PAUSE_MS = 1600;

/** Anel que pulsa em volta do que ela deve tocar. */
function usePulse() {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }] };
}

/** Fase 2: o mesmo botão de calculadora do app, no mesmo canto. Só segue tocando nele. */
function HideLesson({ done, onAct }: { done: boolean; onAct: () => void }) {
  const pulse = usePulse();
  return (
    <View style={styles.hideCorner}>
      {!done ? <Animated.View pointerEvents="none" style={[styles.ring, pulse]} /> : null}
      <Pressable
        testID="lesson-quick-exit"
        accessibilityRole="button"
        accessibilityLabel="Sair rápido"
        hitSlop={8}
        disabled={done}
        onPress={onAct}
        style={[styles.exit, done && { backgroundColor: c.operatorKey }]}
      >
        <Calculator size={28} color={c.text} />
      </Pressable>
    </View>
  );
}

/** Fase 3: segurar o C de verdade; o círculo enche em 3 s. Soltar antes recomeça. */
function ForgotLesson({ done, onAct }: { done: boolean; onAct: () => void }) {
  const fill = useRef(new Animated.Value(0)).current;
  const pulse = usePulse();
  const [early, setEarly] = useState(false);
  const start = () => {
    setEarly(false);
    Animated.timing(fill, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start();
  };
  const stop = () => {
    if (done) return;
    fill.stopAnimation();
    Animated.timing(fill, { toValue: 0, duration: 200, useNativeDriver: false }).start();
    setEarly(true);
  };
  const height = fill.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
  return (
    <View style={styles.holdArea}>
      <View>
        {!done ? <Animated.View pointerEvents="none" style={[styles.ring, styles.bigRing, pulse]} /> : null}
        <Pressable
          testID="lesson-hold-c"
          accessibilityRole="button"
          accessibilityLabel="Tecla C. Segure até encher"
          disabled={done}
          onPressIn={start}
          onPressOut={stop}
          onLongPress={onAct}
          delayLongPress={HOLD_MS}
          style={[styles.keyC, noSelect]}
        >
          <Animated.View pointerEvents="none" style={[styles.fill, { height: done ? "100%" : height }]} />
          {/* A mesma tecla C da calculadora, desenhada: nada para o navegador selecionar ao segurar. */}
          <ClearGlyph size={56} color={c.text} />
        </Pressable>
      </View>
      <Text
        style={[styles.hint, { opacity: early && !done ? 1 : 0 }]}
        accessibilityLiveRegion="polite"
        accessibilityElementsHidden={!early || done}
        importantForAccessibility={early && !done ? "auto" : "no-hide-descendants"}
      >
        Segure mais um pouco.
      </Text>
    </View>
  );
}

type Props = { step: number; code: string; onNext: () => void };

/**
 * Fases 2 e 3 do primeiro código: ela aprende fazendo. Só sai da tela depois
 * de tocar no botão da calculadora e de segurar o C (nada é apagado aqui).
 */
export function DisguiseLessons({ step, code, onNext }: Props) {
  const lesson = DISGUISE_LESSONS[step]!;
  const [done, setDone] = useState(false);
  const next = useRef(onNext);
  next.current = onNext;
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => next.current(), LESSON_PAUSE_MS);
    return () => clearTimeout(t);
  }, [done]);
  const act = () => setDone(true);

  return (
    <SafeAreaView style={styles.safe} testID={`disguise-lesson-${lesson.id}`}>
      <View style={styles.top}>
        <PhaseDots at={step + 1} total={SETUP_PHASES} />
        {step === 0 && code ? <Text style={styles.saved}>{`Código salvo: ${prettyCode(code)}`}</Text> : null}
      </View>
      <View style={styles.center}>
        {lesson.id === "forgot" ? <ForgotLesson done={done} onAct={act} /> : null}
        {lesson.id === "hide" && !done ? <ArrowUpRight size={72} color={c.operatorKey} accessibilityElementsHidden importantForAccessibility="no" /> : null}
        <Text style={styles.title} accessibilityRole="header">
          {lesson.title}
        </Text>
        <Text style={[styles.text, done && styles.doneText]} accessibilityLiveRegion="polite">
          {done ? lesson.done : lesson.text}
        </Text>
      </View>
      {/* Depois do conteúdo, para ficar por cima e receber o toque. */}
      {lesson.id === "hide" ? <HideLesson done={done} onAct={act} /> : null}
    </SafeAreaView>
  );
}

const EXIT = MIN_TOUCH + 8;
const KEY = 128;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background, padding: 20 },
  top: { gap: 12 },
  saved: { color: c.secondaryText, fontSize: 17 },
  hideCorner: { position: "absolute", zIndex: 2, top: 72, right: 16, alignItems: "center", justifyContent: "center" },
  exit: { width: EXIT, height: EXIT, borderRadius: EXIT / 2, backgroundColor: c.key, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", width: EXIT, height: EXIT, borderRadius: EXIT / 2, borderWidth: 3, borderColor: c.operatorKey },
  bigRing: { width: KEY, height: KEY, borderRadius: KEY / 2 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 20 },
  holdArea: { alignItems: "center", gap: 12 },
  keyC: { width: KEY, height: KEY, borderRadius: KEY / 2, backgroundColor: c.clearKey, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  fill: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: c.operatorKey },
  hint: { color: c.secondaryText, fontSize: 17 },
  title: { color: c.text, fontSize: 30, fontWeight: "700", textAlign: "center" },
  text: { color: c.secondaryText, fontSize: 21, lineHeight: 30, textAlign: "center", maxWidth: 320 },
  doneText: { color: c.text, fontWeight: "600" },
});
