import { Calculator } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { calculatorPalette as c, MIN_TOUCH } from "@/shared/ui/theme";
import { prettyCode } from "../domain/disguiseCode";
import { DISGUISE_LESSONS, SETUP_PHASES, type DisguiseLesson } from "../domain/disguiseHelp";
import { PhaseDots } from "./PhaseDots";

/** Desenho de cada lição: o botão de verdade, grande, para reconhecer depois. */
function Picture({ id }: { id: DisguiseLesson["id"] }) {
  if (id === "hide") {
    return (
      <View style={[styles.picture, styles.round]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Calculator size={64} color={c.text} />
      </View>
    );
  }
  return (
    <View style={[styles.picture, styles.round, { backgroundColor: c.clearKey }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={styles.keyC}>C</Text>
      <Text style={styles.hold}>3 s</Text>
    </View>
  );
}

type Props = { step: number; code: string; onNext: () => void };

/** Fases 2 e 3 do primeiro código: como esconder o app e o que fazer se esquecer. */
export function DisguiseLessons({ step, code, onNext }: Props) {
  const lesson = DISGUISE_LESSONS[step]!;
  return (
    <SafeAreaView style={styles.safe} testID={`disguise-lesson-${lesson.id}`}>
      <View style={styles.top}>
        <PhaseDots at={step + 1} total={SETUP_PHASES} />
        {step === 0 && code ? (
          <Text style={styles.saved} accessibilityLiveRegion="polite">
            {`Código salvo: ${prettyCode(code)}`}
          </Text>
        ) : null}
      </View>
      <View style={styles.center}>
        <Picture id={lesson.id} />
        <Text style={styles.title} accessibilityRole="header">
          {lesson.title}
        </Text>
        <Text style={styles.text}>{lesson.text}</Text>
      </View>
      <Pressable
        testID="disguise-lesson-next"
        accessibilityRole="button"
        onPress={onNext}
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.8 : 1 }]}
      >
        <Text style={styles.buttonText}>{lesson.button}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const PICTURE = 128;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background, padding: 20 },
  top: { gap: 12 },
  saved: { color: c.secondaryText, fontSize: 17 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 20 },
  picture: { width: PICTURE, height: PICTURE, alignItems: "center", justifyContent: "center", backgroundColor: c.key },
  round: { borderRadius: PICTURE / 2 },
  keyC: { color: c.text, fontSize: 56, fontWeight: "600" },
  hold: { position: "absolute", bottom: 14, color: c.text, fontSize: 15, fontWeight: "700" },
  title: { color: c.text, fontSize: 30, fontWeight: "700", textAlign: "center" },
  text: { color: c.secondaryText, fontSize: 20, lineHeight: 28, textAlign: "center", maxWidth: 320 },
  button: { minHeight: MIN_TOUCH + 12, borderRadius: 32, backgroundColor: c.operatorKey, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  buttonText: { color: c.text, fontSize: 20, fontWeight: "700" },
});
