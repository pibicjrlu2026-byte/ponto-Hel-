import { useEffect, useState } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { seenTips } from "@/features/onboarding/data/seenTips";
import { ActionButton } from "@/shared/ui/ActionButton";
import { TextLink } from "@/shared/ui/TextLink";
import { fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";

export type TourCard = { title: string; text: string };

/** Três ideias, uma por cartão: o que fazer numa emergência. */
export const MAP_TOUR: TourCard[] = [
  { title: "Gerar alerta de ajuda", text: "Toque e confirme. O ponto mais perto e seus contatos recebem onde você está." },
  { title: "Ligar 190", text: "O botão vermelho liga para a polícia." },
  { title: "Outro ponto", text: "Toque num H no mapa. ‹ Voltar desfaz." },
];

/** Tour curto na primeira vez que o mapa abre. Mostra uma vez; "Pular" encerra. */
export function MapTour() {
  const palette = usePalette();
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    void seenTips.seen("mapTour").then((seen) => !seen && setStep(0));
  }, []);

  if (step === null) return null;
  const finish = () => {
    void seenTips.markSeen("mapTour");
    setStep(null);
  };
  const card = MAP_TOUR[step]!;
  const last = step === MAP_TOUR.length - 1;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={finish}>
      <View style={styles.backdrop}>
        <View testID="map-tour" style={[styles.card, { backgroundColor: palette.elevated }]} accessibilityLiveRegion="polite">
          <Text style={[styles.counter, { color: palette.muted }]}>{`${step + 1} de ${MAP_TOUR.length}`}</Text>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
            {card.title}
          </Text>
          <Text style={[styles.text, { color: palette.muted }]}>{card.text}</Text>
          <ActionButton testID="map-tour-next" label={last ? "Entendi" : "Próximo"} variant="primary" onPress={() => (last ? finish() : setStep(step + 1))} />
          {!last ? <TextLink testID="map-tour-skip" label="Pular" align="center" onPress={finish} /> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  card: { margin: spacing.sm, padding: spacing.lg, borderRadius: radius.card, gap: spacing.sm },
  counter: { fontSize: 12, fontWeight: "600", letterSpacing: 0.8 },
  title: { fontSize: fontSize.cardTitle, fontWeight: "700" },
  text: { fontSize: fontSize.body, lineHeight: 22 },
});
