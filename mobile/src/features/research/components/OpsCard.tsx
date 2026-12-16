import { CircleAlert, CircleCheck, TriangleAlert, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { usePaged } from "@/shared/hooks/usePaged";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { TextLink } from "@/shared/ui/TextLink";
import { SelectField } from "@/shared/ui/SelectField";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { showToast } from "@/shared/ui/toast";
import { radius, spacing, useDepth, usePalette } from "@/shared/ui/theme";
import {
  actorText,
  deviceText,
  fieldsText,
  filterOps,
  opsCategory,
  opsLabel,
  OPS_CATEGORY_LABELS,
  OPS_FILTERS,
  OPS_REVIEW,
  placeText,
  reviewOptions,
  type OpsEvent,
  type OpsFilter,
  type OpsReport,
  type OpsReviewStatus,
} from "../domain/ops";
import { Chips } from "./Chips";

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const fullWhen = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "medium" });

function Detail({ label, value, testID }: { label: string; value: string; testID?: string }) {
  const p = usePalette();
  return (
    <View style={styles.detail}>
      <Text style={[styles.detailLabel, { color: p.muted }]}>{label}</Text>
      <Text testID={testID} selectable style={[styles.detailValue, { color: p.text }]}>{value}</Text>
    </View>
  );
}

function OpsEventDetails({
  event,
  onClose,
  onReview,
}: {
  event: OpsEvent | null;
  onClose: () => void;
  onReview: (eventId: string, status: Exclude<OpsReviewStatus, "open">) => Promise<void>;
}) {
  const p = usePalette();
  const depth = useDepth();
  const [saving, setSaving] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  if (!event) return null;
  const category = OPS_CATEGORY_LABELS[opsCategory(event)];
  const reviewStatus = event.reviewStatus ?? "open";
  const reviewable = event.level !== "info";
  const updateReview = async (status: Exclude<OpsReviewStatus, "open">) => {
    if (!event.id) return;
    setSaving(true);
    setReviewError(null);
    try {
      await onReview(event.id, status);
      showToast(`Marcado como ${OPS_REVIEW[status].label.toLowerCase()}.`);
    } catch {
      setReviewError("Não foi possível atualizar a revisão. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Fechar detalhes" onPress={onClose} />
        <ScrollView
          testID="ops-event-details"
          accessibilityViewIsModal
          style={[styles.detailsCard, depth, { backgroundColor: p.elevated, borderColor: p.border }]}
          contentContainerStyle={styles.detailsContent}
        >
          <Text accessibilityRole="header" style={[styles.detailsTitle, { color: p.text }]}>{opsLabel(event)}</Text>
          <Detail label="Classificação" value={category} testID="ops-category" />
          <Detail label="Data e hora" value={fullWhen(event.at)} />
          <Detail label="Origem" value={event.source === "app" ? "Aplicativo" : "API"} />
          <Detail label="Solicitação" value={`${event.method} ${event.route}`} />
          <Detail label="Resposta" value={`HTTP ${event.status || "sem resposta"} · ${event.durationMs} ms`} />
          <Detail label="ID de rastreabilidade" value={event.requestId || "Não disponível"} />
          <Detail label="Erro registrado" value={event.message ?? "Nenhum detalhe de erro registrado"} />
          <Detail label="Quem fez" value={actorText(event)} testID="ops-actor" />
          <Detail label="Dispositivo e sistema operacional" value={deviceText(event)} />
          <Detail label="Localização" value={placeText(event)} />
          <Detail label="Dados enviados" value={fieldsText(event)} />
          {reviewable ? (
            <>
              <SelectField testID="ops-review" label="Situação" options={reviewOptions(reviewStatus)} value={reviewStatus} disabled={saving || !event.id} onChange={(status) => { if (status !== "open" && status !== reviewStatus) void updateReview(status); }} />
              {event.reviewedAt ? <Body muted>{`Marcado por ${event.reviewerName ?? "conta sem nome"} em ${fullWhen(event.reviewedAt)}`}</Body> : null}
            </>
          ) : null}
          <ErrorText onDismiss={() => setReviewError(null)}>{reviewError}</ErrorText>
          <ActionButton label="Fechar detalhes" variant="secondary" onPress={onClose} />
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Aviso no topo do painel para falhas que a pessoa ainda não viu. */
export function OpsAlert({ failures, onOpen, onDismiss }: { failures: number; onOpen: () => void; onDismiss: () => void }) {
  const p = usePalette();
  if (failures === 0) return null;
  return (
    <View testID="ops-alerta" accessibilityRole="alert" style={[styles.alert, { backgroundColor: p.dangerSurface, borderColor: p.dangerBorder }]}>
      <View style={[styles.alertIcon, { backgroundColor: p.danger }]}>
        <TriangleAlert color={p.onEmergency} size={20} />
      </View>
      <View style={styles.grow}>
        <Text style={[styles.alertTitle, { color: p.danger }]}>
          {failures === 1 ? "1 falha nova" : `${failures} falhas novas`}
        </Text>
      </View>
      <TextLink testID="ops-ver" label="Ver" accessibilityLabel="Ver falhas do sistema" onPress={onOpen} />
      <Pressable testID="ops-dispensar" accessibilityRole="button" accessibilityLabel="Dispensar aviso" hitSlop={8} onPress={onDismiss} style={styles.dismiss}>
        <X color={p.danger} size={20} />
      </Pressable>
    </View>
  );
}

/** Saúde do sistema: falhas e ações concluídas (rastreabilidade), com quem fez e de onde. */
export function OpsCard({
  report,
  error,
  onReload,
  onReview,
}: {
  report: OpsReport | null;
  error: boolean;
  onReload: () => void;
  onReview: (eventId: string, status: Exclude<OpsReviewStatus, "open">) => Promise<void>;
}) {
  const p = usePalette();
  const [filter, setFilter] = useState<OpsFilter>("erros");
  const [selected, setSelected] = useState<OpsEvent | null>(null);
  const [errorDismissed, setErrorDismissed] = useState(false);
  const events = useMemo(() => (report ? filterOps(report.events, filter) : []), [report, filter]);
  const paged = usePaged(events, filter);
  // Depois de revisar, os detalhes abertos mostram o evento já atualizado.
  const current = report?.events.find((e) => e.id && e.id === selected?.id) ?? selected;
  useEffect(() => setErrorDismissed(false), [error, report]);
  return (
    <>
      <SectionTitle>Saúde do sistema</SectionTitle>
      <Card raised>
        {error && !errorDismissed ? <ErrorText onDismiss={() => setErrorDismissed(true)}>Não foi possível carregar o registro agora.</ErrorText> : null}
        {!report && !error ? <SkeletonList rows={2} testID="ops-skeleton" /> : null}
        {report ? (
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={[styles.value, { color: report.errors24h ? p.danger : p.text }]}>{report.errors24h}</Text>
              <Text style={[styles.statLabel, { color: p.muted }]}>falhas em 24 h</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.value, { color: p.text }]}>{report.completed24h}</Text>
              <Text style={[styles.statLabel, { color: p.muted }]}>ações concluídas em 24 h</Text>
            </View>
          </View>
        ) : null}
        <Chips items={OPS_FILTERS} value={filter} onChange={setFilter} />
        {report && events.length === 0 ? <Body muted>{filter === "erros" ? "Nenhuma falha registrada nos últimos 30 dias." : "Nada registrado."}</Body> : null}
        {paged.items.map((e, i) => {
          const Icon = e.level === "error" ? CircleAlert : e.level === "warn" ? TriangleAlert : CircleCheck;
          const review = e.level === "info" ? null : OPS_REVIEW[e.reviewStatus ?? "open"];
          const color = e.level === "error" ? p.danger : e.level === "warn" ? p.warning : p.success;
          return (
            <Pressable
              key={`${e.requestId}-${i}`}
              testID={`ops-event-${i}`}
              accessibilityRole="button"
              accessibilityLabel={`Abrir detalhes: ${opsLabel(e)}, status ${e.status || "sem resposta"}`}
              onPress={() => setSelected(e)}
              style={[styles.row, { borderTopColor: p.divider }]}
            >
              <Icon color={color} size={18} />
              <View style={styles.grow}>
                <Text style={[styles.what, { color: p.text }]}>
                  {opsLabel(e)}
                  {e.status ? ` · ${e.status}` : ""}
                </Text>
                <Text style={[styles.meta, { color: p.muted }]}>
                  {when(e.at)} · {e.source === "app" ? "app" : "API"} · {e.route}
                </Text>
                {e.message ? <Text style={[styles.meta, { color: p.muted }]}>{e.message}</Text> : null}
                {review ? <StatusBadge text={review.label} tone={review.tone} /> : null}
              </View>
            </Pressable>
          );
        })}
        <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
        <TextLink label="Atualizar" onPress={onReload} />
      </Card>
      <OpsEventDetails event={current} onClose={() => setSelected(null)} onReview={onReview} />
    </>
  );
}

const styles = StyleSheet.create({
  alert: { flexDirection: "row", gap: spacing.sm, alignItems: "center", borderWidth: 1, borderRadius: radius.lg, padding: spacing.md },
  alertIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  alertTitle: { fontSize: 16, lineHeight: 21, fontWeight: "800" },
  dismiss: { minWidth: 32, minHeight: 44, alignItems: "center", justifyContent: "center" },
  grow: { flex: 1, gap: 2 },
  stats: { flexDirection: "row" },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  value: { fontSize: 26, fontWeight: "800" },
  statLabel: { fontSize: 12, textAlign: "center" },
  row: { flexDirection: "row", gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  what: { fontSize: 15, fontWeight: "700" },
  meta: { fontSize: 12 },
  backdrop: { flex: 1, backgroundColor: "rgba(20,16,20,0.55)", justifyContent: "center", padding: spacing.lg },
  detailsCard: { borderWidth: 2, borderRadius: radius.card, maxHeight: "90%", maxWidth: 560, width: "100%", alignSelf: "center" },
  detailsContent: { padding: spacing.lg, gap: spacing.md },
  detailsTitle: { fontSize: 22, fontWeight: "800" },
  detail: { gap: spacing.xs },
  detailLabel: { fontSize: 13, fontWeight: "700" },
  detailValue: { fontSize: 15, lineHeight: 21 },
});
