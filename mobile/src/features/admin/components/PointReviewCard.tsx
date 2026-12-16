import { useState } from "react";
import { usePaged } from "@/shared/hooks/usePaged";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { StyleSheet, Text, View } from "react-native";
import { AdminDocument } from "@/features/userAdmin/components/AdminDocument";
import { formatCnpj } from "@/shared/format/cnpj";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Checkbox } from "@/shared/ui/Checkbox";
import { Body, Card, ErrorText, Field } from "@/shared/ui/Screen";
import { fontSize, spacing, usePalette } from "@/shared/ui/theme";
import type { AdminPoint } from "../data/adminRepository";
import { ACCREDITATION_CRITERIA, criterionLabel } from "../domain/criteria";
import { describeDecision, REASON_MAX_LENGTH, type DecisionRecord } from "../domain/decision";
import { usePointReview } from "../hooks/usePointReview";
import { currentTerritory } from "@/shared/config/territory";

const NO_DECISIONS: DecisionRecord[] = [];
const DATE = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: currentTerritory().timeZone });

function Row({ label, value }: { label: string; value: string | null }) {
  const palette = usePalette();
  return (
    <Text style={[styles.row, { color: palette.text }]}>
      <Text style={styles.rowLabel}>{label}: </Text>
      {value || "não informado"}
    </Text>
  );
}

/** Todos os dados do cadastro, o checklist de critérios e a decisão (issue #112). */
export function PointReview({ point, onDecided, onError }: { point: AdminPoint; onDecided: () => void; onError?: (error: unknown) => boolean }) {
  const palette = usePalette();
  const r = usePointReview(point, onDecided, undefined, onError);
  const d = r.details;
  const past = usePaged(d?.decisions ?? NO_DECISIONS);
  return (
    <>
      <Row label="Atividade" value={point.activity} />
      <Row label="Endereço" value={point.address} />
      <Row label="Telefone" value={point.phone} />
      <Row label="Horário" value={point.hours} />
      <Row label="Localização" value={point.lat !== null && point.lng !== null ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : null} />
      <Row label="Cadastrado em" value={point.createdAt ? DATE.format(point.createdAt) : null} />
      <Row label="Responsável" value={d ? d.ownerName : "…"} />
      {d && !d.cnpj ? <AdminDocument uid={point.id} /> : <Row label="CNPJ" value={d?.cnpj ? formatCnpj(d.cnpj) : "…"} />}
      {r.incomplete ? <ErrorText>Não foi possível carregar o responsável e as decisões anteriores. Feche e abra de novo antes de decidir.</ErrorText> : null}

      {d && d.decisions.length > 0 ? (
        <View style={styles.history}>
          <Text accessibilityRole="header" style={[styles.subtitle, { color: palette.muted }]}>
            Decisões anteriores
          </Text>
          {past.items.map((h, i) => (
            <Body key={i} muted>
              {describeDecision(h)}
              {h.reason ? `. Motivo: ${h.reason}` : ""}
              {h.criteria.length ? `. Critérios: ${h.criteria.map(criterionLabel).join("; ")}` : ""}
            </Body>
          ))}
          <PaginationControl page={past.page} pages={past.pages} onChange={past.setPage} />
        </View>
      ) : null}

      <Text accessibilityRole="header" style={[styles.subtitle, { color: palette.muted }]}>
        Critérios de credenciamento
      </Text>
      {ACCREDITATION_CRITERIA.map((c) => <Checkbox key={c.id} label={c.label} checked={r.criteria.includes(c.id)} onChange={() => r.toggle(c.id)} />)}
      <Field
        label="Motivo (obrigatório para bloquear; o ponto vê)"
        value={r.reason}
        onChangeText={r.setReason}
        maxLength={REASON_MAX_LENGTH}
        multiline
      />
      <ErrorText>{r.error}</ErrorText>
      <ActionButton label="Aprovar" variant="primary" busy={r.decide.isRunning} busyLabel="Salvando…" onPress={() => void r.decide.trigger("liberado")} />
      <ActionButton label="Bloquear" variant="danger" busy={r.decide.isRunning} busyLabel="Salvando…" onPress={() => void r.decide.trigger("bloqueado")} />
    </>
  );
}

export function PointReviewCard({ point, onDecided }: { point: AdminPoint; onDecided: () => void }) {
  const palette = usePalette();
  const [open, setOpen] = useState(point.status === "pending");
  return (
    <Card>
      <Text style={[styles.title, { color: palette.text }]}>{point.name}</Text>
      {open ? (
        <PointReview point={point} onDecided={onDecided} />
      ) : (
        <>
          {point.address ? <Body muted>{point.address}</Body> : null}
          <ActionButton label="Ver dados e mudar a decisão" accessibilityHint={`Abre o cadastro de ${point.name}`} onPress={() => setOpen(true)} />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.cardTitle, fontWeight: "700" },
  subtitle: { fontSize: 13, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginTop: spacing.sm },
  row: { fontSize: fontSize.body, lineHeight: 23 },
  rowLabel: { fontWeight: "700" },
  history: { gap: spacing.xs },
});
