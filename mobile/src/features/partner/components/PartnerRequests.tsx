import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { IncomingAlertCard } from "@/features/alerts/components/IncomingAlertCard";
import { useIncomingAlerts } from "@/features/alerts/hooks/useIncomingAlerts";
import { CallButton } from "@/features/emergency/components/CallButton";
import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import { Chips } from "@/features/research/components/Chips";
import { usePaged } from "@/shared/hooks/usePaged";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, ErrorText } from "@/shared/ui/Screen";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";
import { countByFilter, REQUEST_FILTERS, requestsIn, type RequestFilter } from "../domain/partnerTabs";

const EMPTY: Record<RequestFilter, string> = {
  abertas: "Nenhum pedido em aberto agora.",
  andamento: "Nenhum atendimento em andamento.",
  concluidas: "Nenhum atendimento concluído ainda.",
};

/** Solicitações de ajuda feitas ao ponto, por etapa, com o 190 sempre à mão. */
export function PartnerRequests() {
  const p = usePalette();
  const { alerts, loading, error, repo } = useIncomingAlerts();
  const [filter, setFilter] = useState<RequestFilter>("abertas");
  const counts = countByFilter(alerts);
  const shown = useMemo(() => requestsIn(alerts, filter), [alerts, filter]);
  const paged = usePaged(shown, filter);
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.safe, { backgroundColor: p.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Solicitações</Text>
        <Chips items={REQUEST_FILTERS.map((f) => ({ id: f.id, label: `${f.label} (${counts[f.id]})` }))} value={filter} onChange={setFilter} />
        <ErrorText>{error}</ErrorText>
        {loading ? <SkeletonList rows={2} /> : null}
        {shown.length === 0 && !loading && !error ? <Body muted>{EMPTY[filter]}</Body> : null}
        {paged.items.map((a) => (
          <IncomingAlertCard key={a.id} alert={a} repo={repo} />
        ))}
        <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
        <CallButton
          testID="solicitacoes-190"
          number={EMERGENCY_NUMBER}
          label={`Suporte emergencial ${EMERGENCY_NUMBER}`}
          message="Se ela estiver em perigo agora, ligue para a polícia."
          variant="emergency"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  title: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 },
});
