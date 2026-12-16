import { ShieldCheck } from "lucide-react-native";
import { useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { spacing, usePalette } from "@/shared/ui/theme";
import { apiAlertHistoryRepository } from "../data/alertHistoryRepository";
import { finishedHelpStore } from "../domain/activeHelp";
import { ServiceRatingForm } from "./ServiceRatingForm";

const SUGGESTIONS = ["Equipe discreta", "Ambiente reservado", "Atendimento ágil", "Me senti segura"];

/** Depois de "Estou em segurança": encerra com calma e pede uma avaliação opcional. */
export function FinishedHelpCard({ onDone }: { onDone: () => void }) {
  const p = usePalette();
  const finished = useSyncExternalStore(finishedHelpStore.subscribe, finishedHelpStore.get);
  if (!finished) return null;
  const done = () => {
    finishedHelpStore.set(null);
    onDone();
  };
  return (
    <View testID="acolhimento-concluido" style={styles.box}>
      <View style={[styles.icon, { backgroundColor: p.primarySurface }]}>
        <ShieldCheck color={p.primary} size={30} />
      </View>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Alerta encerrado</Text>
      <Text style={[styles.text, { color: p.muted }]}>{finished.closedByPoint ? "O ponto encerrou o atendimento." : "Que bom que você está segura."} Ninguém mais vê onde você está.</Text>
      {finished.attended ? (
        <>
      <Text style={[styles.question, { color: p.text }]}>Como foi o atendimento{finished.pointName ? ` em ${finished.pointName}` : ""}? (opcional)</Text>
      <ServiceRatingForm alertId={finished.alertId} rate={apiAlertHistoryRepository.rate} suggestions={SUGGESTIONS} onSaved={done} />
        </>
      ) : null}
      <ActionButton testID="concluir-voltar" label="Concluir e voltar ao mapa" onPress={done} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, alignItems: "stretch" },
  icon: { width: 56, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  title: { fontSize: 22, fontWeight: "800", textAlign: "center" },
  text: { fontSize: 16, lineHeight: 22, textAlign: "center" },
  question: { fontSize: 16, fontWeight: "700" },
});
