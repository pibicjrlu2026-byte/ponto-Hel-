import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmergencyButton } from "@/features/emergency/components/EmergencyButton";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Enter } from "@/shared/ui/motion";
import { spacing, usePalette } from "@/shared/ui/theme";
import { WELCOME } from "../domain/tour";
import { Slide } from "./TourSlide";

/** Primeira tela de quem não entrou: entrar, criar conta ou só ver o mapa. O tipo de conta é perguntado ao criar. */
export function StartScreen({ onSeeMap }: { onSeeMap: () => void }) {
  const p = usePalette();
  const router = useRouter();
  return (
    <SafeAreaView testID="start-screen" edges={["top", "bottom", "left", "right"]} style={[styles.safe, { backgroundColor: p.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Enter style={styles.welcome}>
          <Slide slide={WELCOME} />
        </Enter>
        <Enter delay={80} style={styles.actions}>
          <ActionButton testID="inicio-entrar" label="Entrar" variant="primary" pill onPress={() => router.push("/entrar")} />
          <ActionButton testID="inicio-criar" label="Criar conta" pill onPress={() => router.push("/criar-conta")} />
          <ActionButton testID="inicio-mapa" label="Ver o mapa sem conta" variant="link" onPress={onSeeMap} />
        </Enter>
      </ScrollView>
      <View style={[styles.bar, { borderTopColor: p.border }]}>
        <EmergencyButton />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", gap: spacing.lg + spacing.sm, padding: spacing.lg, width: "100%", maxWidth: 480, alignSelf: "center" },
  welcome: { alignItems: "center" },
  actions: { gap: spacing.sm },
  bar: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, width: "100%", maxWidth: 480, alignSelf: "center" },
});
