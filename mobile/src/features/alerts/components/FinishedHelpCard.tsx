import { ShieldCheck } from "lucide-react-native";
import { useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { spacing, usePalette } from "@/shared/ui/theme";
import { apiAlertHistoryRepository } from "../data/alertHistoryRepository";
import { justifyCancellation } from "../data/alertsApi";
import { finishedHelpStore } from "../domain/activeHelp";
import { CancelReasonForm } from "./CancelReasonForm";
import { ServiceRatingForm } from "./ServiceRatingForm";

const SUGGESTIONS = ["Equipe discreta", "Ambiente reservado", "Atendimento ágil", "Me senti segura"];

/** Fim do alerta: avaliação opcional do atendimento ou, se ela cancelou, o motivo. */
export function FinishedHelpCard({ onDone }: { onDone: () => void }) {
  const p = usePalette();
  const finished = useSyncExternalStore(finishedHelpStore.subscribe, finishedHelpStore.get);
  if (!finished) return null;
  const done = () => {
    finishedHelpStore.set(null);
    onDone();
  };
  const { cancelled } = finished;
  const reasonKey = cancelled?.askReasonKey;
  const closing = cancelled ? "O ponto e os contatos não veem mais onde você está." : `${finished.closedByPoint ? "O ponto encerrou o atendimento." : "Que bom que você está segura."} Ninguém mais vê onde você está.`;
  return (
    <View testID="acolhimento-concluido" style={styles.box}>
      <View style={[styles.icon, { backgroundColor: p.primarySurface }]}>
        <ShieldCheck color={p.primary} size={30} />
      </View>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>{cancelled ? "Alerta cancelado" : "Alerta encerrado"}</Text>
      <Text style={[styles.text, { color: p.muted }]}>{closing}</Text>
      {finished.attended && !cancelled ? (
        <>
          <Text style={[styles.question, { color: p.text }]}>Como foi o atendimento{finished.pointName ? ` em ${finished.pointName}` : ""}? (opcional)</Text>
          <ServiceRatingForm alertId={finished.alertId} rate={apiAlertHistoryRepository.rate} suggestions={SUGGESTIONS} onSaved={done} />
        </>
      ) : null}
      {reasonKey ? (
        <CancelReasonForm justify={(text) => justifyCancellation(reasonKey, text)} onDone={done} />
      ) : (
        <ActionButton testID="concluir-voltar" label="Concluir e voltar ao mapa" onPress={done} />
      )}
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
