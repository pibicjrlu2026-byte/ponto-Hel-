import { StyleSheet, Text } from "react-native";
import { HowToHelpLink } from "@/features/guide/components/HowToHelpLink";
import { SafetyCodeCard } from "@/features/safetyCode/components/SafetyCodeCard";
import { ActionButton } from "@/shared/ui/ActionButton";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, Card, ErrorText, Field } from "@/shared/ui/Screen";
import { usePalette } from "@/shared/ui/theme";
import type { AlertsRepository } from "../data/alertsRepository";
import { alertTitle, closedSummary } from "../domain/incomingAlert";
import { OUTCOME_NOTES_MAX, OUTCOME_TYPES, STATUS_LABEL, type IncomingAlert, type OutcomeType } from "../domain/types";
import { useAlertCase } from "../hooks/useAlertCase";
import { ApproachStatus } from "./ApproachStatus";

const OUTCOME_OPTIONS = (Object.keys(OUTCOME_TYPES) as OutcomeType[]).map((value) => ({ value, label: OUTCOME_TYPES[value] }));

function ClosedSummary({ alert }: { alert: IncomingAlert }) {
  const summary = closedSummary(alert, OUTCOME_TYPES);
  return (
    <>
      {summary ? <Body>{summary}</Body> : null}
      {alert.outcome ? <Body muted>{alert.outcome}</Body> : null}
    </>
  );
}

export function IncomingAlertCard({ alert, repo }: { alert: IncomingAlert; repo: AlertsRepository }) {
  const palette = usePalette();
  const c = useAlertCase(alert, repo);
  const when = alert.createdAt ? alert.createdAt.toLocaleString("pt-BR") : "agora";
  const atMyPoint = alert.toType === "company" && alert.status !== "closed";

  return (
    <Card highlighted={alert.status === "open"}>
      <Text style={[styles.title, { color: palette.text }]}>{alertTitle(alert)}</Text>
      <Text style={[styles.meta, { color: palette.muted }]}>
        {when} · {STATUS_LABEL[alert.status]}
      </Text>
      {atMyPoint ? <ApproachStatus alert={alert} repo={repo} /> : null}
      {atMyPoint && alert.toUid ? <SafetyCodeCard pointId={alert.toUid} audience="ponto" /> : null}
      {atMyPoint ? <HowToHelpLink /> : null}
      {/* Sem localização em alerta encerrado (issue #146): c.location já vem null. */}
      {c.location ? <ActionButton label="Ver onde ela está" variant="primary" onPress={() => void c.showOnMap()} /> : null}
      {alert.status === "open" && <ActionButton label="Estou atendendo" busy={c.busy} busyLabel="Salvando…" onPress={() => void c.acknowledge()} />}
      {alert.status === "closed" ? (
        <ClosedSummary alert={alert} />
      ) : (
        <>
          <Body muted>Como terminou o atendimento?</Body>
          <OptionGroup options={OUTCOME_OPTIONS} value={c.outcomeType} onChange={c.setOutcomeType} direction="column" />
          <Field label="Observações (opcional)" value={c.notes} onChangeText={c.setNotes} multiline maxLength={OUTCOME_NOTES_MAX} />
          <ErrorText>{c.error}</ErrorText>
          <ActionButton
            label="Encerrar atendimento"
            busy={c.busy}
            busyLabel="Salvando…"
            disabled={!c.outcomeType}
            onPress={() => void c.close()}
          />
        </>
      )}
      {alert.status === "closed" ? <ErrorText>{c.error}</ErrorText> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "700" },
  meta: { fontSize: 15 },
});
