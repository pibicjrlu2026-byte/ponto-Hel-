import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { IncomingAlertCard } from "@/features/alerts/components/IncomingAlertCard";
import { useIncomingAlerts } from "@/features/alerts/hooks/useIncomingAlerts";
import { CallButton } from "@/features/emergency/components/CallButton";
import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import { noSelect } from "@/shared/ui/noSelect";
import { Body, ErrorText } from "@/shared/ui/Screen";
import { fontSize, MIN_TOUCH, radius, spacing, usePalette } from "@/shared/ui/theme";
import { countByFilter, REQUEST_FILTERS, requestsIn, type RequestFilter } from "../domain/partnerTabs";

const EMPTY: Record<RequestFilter, string> = {
  abertas: "Nenhum pedido em aberto agora.",
  andamento: "Nenhum atendimento em andamento.",
  concluidas: "Nenhum atendimento concluído ainda.",
};

/** Solicitações de ajuda feitas ao ponto, por etapa, com o 190 sempre à mão. */
export function PartnerRequests() {
  const p = usePalette();
  const { alerts, error, repo } = useIncomingAlerts();
  const [filter, setFilter] = useState<RequestFilter>("abertas");
  const counts = countByFilter(alerts);
  const shown = requestsIn(alerts, filter);
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.safe, { backgroundColor: p.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Solicitações</Text>
        <View accessibilityRole="tablist" style={styles.chips}>
          {REQUEST_FILTERS.map((f) => {
            const on = f.id === filter;
            return (
              <Pressable
                key={f.id}
                testID={`filtro-${f.id}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setFilter(f.id)}
                style={[styles.chip, noSelect, { backgroundColor: on ? p.primary : p.elevated, borderColor: on ? p.primary : p.primarySurface }]}
              >
                <Text selectable={false} style={[styles.chipText, { color: on ? p.onPrimary : p.text }]}>
                  {f.label} ({counts[f.id]})
                </Text>
              </Pressable>
            );
          })}
        </View>
        <ErrorText>{error}</ErrorText>
        {shown.length === 0 && !error ? <Body muted>{EMPTY[filter]}</Body> : null}
        {shown.map((a) => (
          <IncomingAlertCard key={a.id} alert={a} repo={repo} />
        ))}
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
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  chip: { minHeight: MIN_TOUCH - 8, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, justifyContent: "center" },
  chipText: { fontSize: fontSize.small, fontWeight: "700" },
});
