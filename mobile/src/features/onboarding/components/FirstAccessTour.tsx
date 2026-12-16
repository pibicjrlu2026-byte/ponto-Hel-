import { ArrowLeft, Award, BarChart3, BellRing, Calculator, ListChecks, MapPin, Store, UserRound, UsersRound, Vibrate, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAndroidBack } from "@/shared/hooks/useAndroidBack";
import { ActionButton } from "@/shared/ui/ActionButton";
import { MIN_TOUCH, radius, spacing, usePalette } from "@/shared/ui/theme";
import type { AppMode } from "../domain/appMode";
import { FINISH_LABEL, MODE_OPTIONS, MODE_SLIDES, nextStep, previousStep, stepPosition, WELCOME, type TourIcon, type TourSlide, type TourStep } from "../domain/tour";

const ICONS: Record<TourIcon, LucideIcon> = {
  map: MapPin,
  alert: BellRing,
  calculator: Calculator,
  vibrate: Vibrate,
  award: Award,
  user: UserRound,
  store: Store,
  list: ListChecks,
  report: BarChart3,
  users: UsersRound,
};

function Dots({ step }: { step: TourStep }) {
  const p = usePalette();
  const { index, total } = stepPosition(step);
  return (
    <View accessible accessibilityLabel={`Passo ${index + 1} de ${total}`} style={styles.dots}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.dot, { backgroundColor: i === index ? p.primary : p.border, width: i === index ? 22 : 8 }]} />
      ))}
    </View>
  );
}

export function Slide({ slide }: { slide: TourSlide }) {
  const p = usePalette();
  const Icon = ICONS[slide.icon];
  return (
    <View style={styles.slide}>
      <View style={[styles.hero, { backgroundColor: p.primarySurface, borderColor: p.primary }]}>
        <Icon size={56} color={p.primary} strokeWidth={1.8} />
      </View>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>
        {slide.title}
      </Text>
      <Text style={[styles.text, { color: p.muted }]}>{slide.text}</Text>
    </View>
  );
}

function Choice({ chosen, onChoose }: { chosen: AppMode | null; onChoose: (m: AppMode) => void }) {
  const p = usePalette();
  return (
    <View style={styles.choice}>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>
        Quem vai usar este celular?
      </Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {MODE_OPTIONS.map((o) => {
          const selected = chosen === o.mode;
          const Icon = ICONS[o.icon];
          return (
            <Pressable
              key={o.mode}
              testID={`tour-mode-${o.mode}`}
              accessibilityRole="radio"
              accessibilityLabel={`${o.title}. ${o.text}`}
              accessibilityState={{ checked: selected }}
              onPress={() => onChoose(o.mode)}
              style={({ pressed }) => [
                styles.option,
                { borderColor: selected ? p.primary : p.border, backgroundColor: selected ? p.primarySurface : p.background, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <View style={[styles.optionIcon, { backgroundColor: selected ? p.primary : p.surface }]}>
                <Icon size={26} color={selected ? p.onPrimary : p.primary} />
              </View>
              <View style={styles.flex}>
                <Text style={[styles.optionTitle, { color: p.text }]}>{o.title}</Text>
                <Text style={[styles.optionText, { color: p.muted }]}>{o.text}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Tour do primeiro acesso, sem conta: apresenta o app e pergunta quem vai usar o celular. */
export function FirstAccessTour({ onFinish }: { onFinish: (choice: AppMode) => void }) {
  const p = usePalette();
  const [step, setStep] = useState<TourStep>({ kind: "welcome" });
  const [chosen, setChosen] = useState<AppMode | null>(null);

  const next = () => {
    const n = nextStep(step, chosen);
    if (n === "finish") {
      if (chosen) onFinish(chosen);
    } else setStep(n);
  };
  const back = () => setStep(previousStep(step));
  // Voltar do Android volta um passo do tour; nas boas-vindas fica o padrão (sair do app).
  useAndroidBack(() => {
    if (step.kind === "welcome") return false;
    back();
    return true;
  });
  const lastSlide = step.kind === "slide" && nextStep(step, chosen) === "finish";
  const label = step.kind === "welcome" ? "Começar" : lastSlide && chosen ? FINISH_LABEL[chosen] : "Continuar";

  return (
    <SafeAreaView testID="first-access-tour" edges={["top", "bottom", "left", "right"]} style={[styles.safe, { backgroundColor: p.background }]}>
      <View style={styles.top}>
        {step.kind === "welcome" ? (
          <View style={styles.backSpace} />
        ) : (
          <Pressable testID="tour-back" accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={8} onPress={back} style={styles.back}>
            {/* Mesma seta do cabeçalho das outras telas. */}
            <ArrowLeft size={26} color={p.text} />
          </Pressable>
        )}
        <Dots step={step} />
        <View style={styles.backSpace} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {step.kind === "welcome" ? <Slide slide={WELCOME} /> : null}
        {step.kind === "choice" ? <Choice chosen={chosen} onChoose={setChosen} /> : null}
        {step.kind === "slide" ? <Slide slide={MODE_SLIDES[step.mode][step.index]!} /> : null}
      </ScrollView>
      <View style={[styles.bar, { borderTopColor: p.border }]}>
        <ActionButton testID="tour-next" label={label} variant="primary" disabled={step.kind === "choice" && !chosen} onPress={next} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  back: { minHeight: MIN_TOUCH - 8, justifyContent: "center", width: 96 },
  backSpace: { width: 96 },
  dots: { flexDirection: "row", gap: 6, alignItems: "center" },
  dot: { height: 8, borderRadius: 4 },
  content: { flexGrow: 1, justifyContent: "center", padding: spacing.lg },
  slide: { alignItems: "center", gap: spacing.md },
  hero: { width: 128, height: 128, borderRadius: 64, borderWidth: 2, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  title: { fontSize: 28, fontWeight: "800", textAlign: "center", lineHeight: 34 },
  text: { fontSize: 18, textAlign: "center", lineHeight: 26, maxWidth: 340 },
  choice: { gap: spacing.lg },
  options: { gap: spacing.sm },
  option: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderWidth: 2, borderRadius: radius.lg, padding: spacing.md, minHeight: MIN_TOUCH + 24 },
  optionIcon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  optionTitle: { fontSize: 18, fontWeight: "800" },
  optionText: { fontSize: 15, lineHeight: 21, marginTop: 2 },
  bar: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
