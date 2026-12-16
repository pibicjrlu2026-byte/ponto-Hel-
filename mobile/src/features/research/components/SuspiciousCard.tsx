import { ShieldAlert } from "lucide-react-native";
import { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { usePaged } from "@/shared/hooks/usePaged";
import { ActionButton } from "@/shared/ui/ActionButton";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { mapUrl, openCancellations, REVIEW_LABELS, whereText, type CancellationDecision, type SuspiciousCancellation } from "../domain/cancellations";

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Aviso no topo do painel: fica até a equipe decidir cada caso. */
export function SuspiciousAlert({ items, onOpen }: { items: SuspiciousCancellation[] | null; onOpen: () => void }) {
  const p = usePalette();
  const open = openCancellations(items ?? []);
  if (!open) return null;
  return (
    <View testID="suspeitas-alerta" accessibilityRole="alert" style={[styles.alert, { backgroundColor: p.dangerSurface, borderColor: p.dangerBorder }]}>
      <ShieldAlert color={p.danger} size={24} />
      <Text style={[styles.alertTitle, { color: p.danger }]}>{open === 1 ? "1 atividade suspeita" : `${open} atividades suspeitas`}</Text>
      <TextLink testID="suspeitas-ver" label="Ver" accessibilityLabel="Ver atividades suspeitas" onPress={onOpen} />
    </View>
  );
}

function Item({ item, onReview }: { item: SuspiciousCancellation; onReview: (id: string, status: CancellationDecision) => Promise<void> }) {
  const p = usePalette();
  const [error, setError] = useState<string | null>(null);
  const decide = useGuardedAction(async (status: CancellationDecision) => {
    setError(null);
    await onReview(item.id, status).catch(() => setError("Não foi possível salvar. Tente de novo."));
  });
  const { place } = item;
  return (
    <View testID={`suspeita-${item.id}`} style={[styles.item, { borderTopColor: p.divider }]}>
      <Text selectable style={[styles.where, { color: p.text }]}>{whereText(item)}</Text>
      <Text style={[styles.meta, { color: p.muted }]}>
        {item.alertAt ? `Alerta em ${when(item.alertAt)}. ` : ""}Cancelado em {when(item.cancelledAt)}, sem justificativa.
      </Text>
      {item.pointName ? <Text style={[styles.meta, { color: p.muted }]}>Ponto avisado: {item.pointName}</Text> : null}
      <Text style={[styles.status, { color: item.review === "open" ? p.danger : p.muted }]}>{REVIEW_LABELS[item.review]}</Text>
      {place ? <TextLink label="Ver no mapa" onPress={() => void Linking.openURL(mapUrl(place)).catch(() => setError("Não foi possível abrir o mapa."))} /> : null}
      {item.review === "open" ? (
        <>
          <ActionButton testID={`suspeita-enviada-${item.id}`} label="Marcar como enviado à polícia" variant="primary" disabled={decide.isRunning} onPress={() => void decide.trigger("forwarded")} />
          <ActionButton testID={`suspeita-descartada-${item.id}`} label="Descartar" disabled={decide.isRunning} onPress={() => void decide.trigger("dismissed")} />
        </>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

type CardProps = { items: SuspiciousCancellation[] | null; error: boolean; onReview: (id: string, status: CancellationDecision) => Promise<void> };

/** Alertas cancelados sem justificativa, com o endereço de onde saíram. */
export function SuspiciousCard({ items, error, onReview }: CardProps) {
  // O que falta decidir vem primeiro; dentro de cada grupo, o mais recente.
  const sorted = [...(items ?? [])].sort((a, b) => Number(b.review === "open") - Number(a.review === "open"));
  const paged = usePaged(sorted, "suspeitas");
  return (
    <>
      <SectionTitle>Atividades suspeitas</SectionTitle>
      <Card raised>
        <Body muted>Alertas cancelados sem justificativa. O app não envia nada à polícia: a equipe envia e registra aqui.</Body>
        <ErrorText>{error ? "Não foi possível carregar as atividades suspeitas." : null}</ErrorText>
        {!items && !error ? <SkeletonList rows={1} /> : null}
        {items?.length === 0 ? <Body>Nenhuma atividade suspeita.</Body> : null}
        {paged.items.map((item) => <Item key={item.id} item={item} onReview={onReview} />)}
        <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  alert: { flexDirection: "row", gap: spacing.sm, alignItems: "center", borderWidth: 1, borderRadius: radius.lg, padding: spacing.md },
  alertTitle: { flex: 1, fontSize: 16, lineHeight: 21, fontWeight: "800" },
  item: { gap: spacing.xs, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  where: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
  meta: { fontSize: 14, lineHeight: 20 },
  status: { fontSize: 15, fontWeight: "700" },
});
