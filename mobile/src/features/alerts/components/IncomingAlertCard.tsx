import { CircleCheck, Siren } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CallButton } from "@/features/emergency/components/CallButton";
import { EMERGENCY_NUMBER } from "@/features/emergency/emergencyNumber";
import { HowToHelpLink } from "@/features/guide/components/HowToHelpLink";
import { SafetyCodeCard } from "@/features/safetyCode/components/SafetyCodeCard";
import { ActionButton } from "@/shared/ui/ActionButton";
import { noSelect } from "@/shared/ui/noSelect";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, Card, ErrorText, Field } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { MIN_TOUCH, spacing, usePalette } from "@/shared/ui/theme";
import type { AlertsRepository } from "../data/alertsRepository";
import { alertTitle, caseStage, closedSummary, type CaseStage } from "../domain/incomingAlert";
import { OUTCOME_NOTES_MAX, OUTCOME_TYPES, STATUS_LABEL, type IncomingAlert, type OutcomeType } from "../domain/types";
import { useAlertCase } from "../hooks/useAlertCase";
import { ApproachStatus } from "./ApproachStatus";

const OUTCOME_OPTIONS = (Object.keys(OUTCOME_TYPES) as OutcomeType[]).map((value) => ({ value, label: OUTCOME_TYPES[value] }));

const STAGE_TITLE: Record<CaseStage, string> = {
  novo: "Novo alerta de acolhimento",
  acompanhando: "Acompanhando a chegada",
  acolhendo: "Acolhimento em curso",
  encerrado: "Atendimento finalizado",
};

/** Preparação rápida da equipe enquanto ela está a caminho (só neste aparelho). */
const CHECKLIST = ["Sala reservada e discreta pronta", "Colega da recepção avisado", "Aguardar perto da porta, com discrição"];

/** O que fazer quando ela chega (resumo do Como atender). */
const PROTOCOL = [
  "Ofereça água e um lugar reservado.",
  "Fale baixo, sem pressa e sem julgar.",
  "Deixe que ela decida os próximos passos.",
  "Se ela pedir, ajude a chamar contatos ou o 190.",
];

type Case = ReturnType<typeof useAlertCase>;

function ClosedSummary({ alert }: { alert: IncomingAlert }) {
  const summary = closedSummary(alert, OUTCOME_TYPES);
  return (
    <>
      {summary ? <Body>{summary}</Body> : null}
      {alert.outcome ? <Body muted>{alert.outcome}</Body> : null}
    </>
  );
}

function CloseForm({ c, label }: { c: Case; label: string }) {
  return (
    <>
      <Body muted>Como terminou o atendimento?</Body>
      <OptionGroup options={OUTCOME_OPTIONS} value={c.outcomeType} onChange={c.setOutcomeType} direction="column" />
      <Field label="Observações (opcional, sem dados pessoais)" value={c.notes} onChangeText={c.setNotes} multiline maxLength={OUTCOME_NOTES_MAX} />
      <ErrorText>{c.error}</ErrorText>
      <ActionButton label={label} variant="primary" busy={c.busy} busyLabel="Salvando…" disabled={!c.outcomeType} onPress={() => void c.close()} />
    </>
  );
}

/** Encerrar antes de ela chegar (ex.: não apareceu), escondido para não competir com o passo principal. */
function CloseEarly({ c }: { c: Case }) {
  const [open, setOpen] = useState(false);
  return open ? <CloseForm c={c} label="Encerrar atendimento" /> : <TextLink testID="encerrar-antes" label="Encerrar sem acolhimento" onPress={() => setOpen(true)} />;
}

function Checklist() {
  const p = usePalette();
  const [done, setDone] = useState<boolean[]>(CHECKLIST.map(() => false));
  return (
    <View style={styles.list}>
      <Text style={[styles.subtitle, { color: p.text }]}>Preparação da equipe</Text>
      {CHECKLIST.map((item, i) => (
        <Pressable
          key={item}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done[i] }}
          onPress={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
          style={[styles.check, noSelect]}
        >
          <View style={[styles.box, { borderColor: p.primary, backgroundColor: done[i] ? p.primary : "transparent" }]}>
            {done[i] ? <Text style={[styles.tick, { color: p.onPrimary }]}>✓</Text> : null}
          </View>
          <Text selectable={false} style={[styles.checkText, { color: p.text }]}>{item}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Protocol() {
  const p = usePalette();
  return (
    <View style={styles.list}>
      <Text style={[styles.subtitle, { color: p.text }]}>Protocolo de acolhimento</Text>
      {PROTOCOL.map((line) => (
        <Text key={line} style={[styles.bullet, { color: p.text }]}>• {line}</Text>
      ))}
    </View>
  );
}

/** Alerta para o estabelecimento, em etapas: novo → acompanhando → acolhendo → finalizado. */
function PointCase({ alert, repo }: { alert: IncomingAlert; repo: AlertsRepository }) {
  const p = usePalette();
  const c = useAlertCase(alert, repo);
  const stage = caseStage(alert);
  const when = alert.createdAt ? alert.createdAt.toLocaleString("pt-BR") : "agora";
  const Icon = stage === "novo" ? Siren : CircleCheck;
  return (
    <Card highlighted={stage === "novo"} raised={stage !== "novo"}>
      <View style={styles.head}>
        {stage !== "acompanhando" ? <Icon color={stage === "novo" ? p.emergency : p.primary} size={24} /> : null}
        <Text accessibilityRole="header" style={[styles.title, { color: stage === "novo" ? p.emergency : p.text }]}>{STAGE_TITLE[stage]}</Text>
      </View>
      <Text style={[styles.meta, { color: p.muted }]}>{when} · {STATUS_LABEL[alert.status]}</Text>

      {stage === "novo" || stage === "acompanhando" ? <ApproachStatus alert={alert} repo={repo} /> : null}
      {stage === "acolhendo" ? <Body>Ela chegou ao estabelecimento. Converse em um lugar reservado.</Body> : null}
      {stage !== "encerrado" && alert.toUid ? <SafetyCodeCard pointId={alert.toUid} audience="ponto" /> : null}

      {stage === "novo" ? (
        <>
          <ActionButton testID="confirmar-recebimento" label="Confirmar recebimento e preparar sala" variant="primary" busy={c.busy} busyLabel="Salvando…" onPress={() => void c.acknowledge()} />
          {c.location ? <ActionButton label="Ver onde ela está" onPress={() => void c.showOnMap()} /> : null}
          <ErrorText>{c.error}</ErrorText>
          <CloseEarly c={c} />
        </>
      ) : null}

      {stage === "acompanhando" ? (
        <>
          <Checklist />
          {c.location ? <ActionButton label="Ver onde ela está" onPress={() => void c.showOnMap()} /> : null}
          <ActionButton testID="registrar-chegada" label="Registrar chegada dela" variant="primary" busy={c.busy} busyLabel="Salvando…" onPress={() => void c.markArrived()} />
          <ErrorText>{c.error}</ErrorText>
          <CloseEarly c={c} />
        </>
      ) : null}

      {stage === "acolhendo" ? (
        <>
          <Protocol />
          <HowToHelpLink />
          <CloseForm c={c} label="Concluir acolhimento" />
          <CallButton number={EMERGENCY_NUMBER} label={`Suporte de emergência ${EMERGENCY_NUMBER}`} message="Ligue se ela pedir ou se houver perigo agora." variant="emergency" />
        </>
      ) : null}

      {stage === "encerrado" ? (
        <>
          <ClosedSummary alert={alert} />
          <Body muted>Registro anônimo: o app não guarda o nome dela.</Body>
          <ErrorText>{c.error}</ErrorText>
        </>
      ) : null}
      {stage === "novo" ? <HowToHelpLink /> : null}
    </Card>
  );
}

/** Alerta recebido como contato de confiança: andamento e desfecho, como antes. */
function ContactCase({ alert, repo }: { alert: IncomingAlert; repo: AlertsRepository }) {
  const palette = usePalette();
  const c = useAlertCase(alert, repo);
  const when = alert.createdAt ? alert.createdAt.toLocaleString("pt-BR") : "agora";
  return (
    <Card highlighted={alert.status === "open"}>
      <Text style={[styles.title, { color: palette.text }]}>{alertTitle(alert)}</Text>
      <Text style={[styles.meta, { color: palette.muted }]}>
        {when} · {STATUS_LABEL[alert.status]}
      </Text>
      {/* Sem localização em alerta encerrado (issue #146): c.location já vem null. */}
      {c.location ? <ActionButton label="Ver onde ela está" variant="primary" onPress={() => void c.showOnMap()} /> : null}
      {alert.status === "open" && <ActionButton label="Estou atendendo" busy={c.busy} busyLabel="Salvando…" onPress={() => void c.acknowledge()} />}
      {alert.status === "closed" ? (
        <>
          <ClosedSummary alert={alert} />
          <ErrorText>{c.error}</ErrorText>
        </>
      ) : (
        <CloseForm c={c} label="Encerrar atendimento" />
      )}
    </Card>
  );
}

export function IncomingAlertCard({ alert, repo }: { alert: IncomingAlert; repo: AlertsRepository }) {
  return alert.toType === "company" ? <PointCase alert={alert} repo={repo} /> : <ContactCase alert={alert} repo={repo} />;
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  title: { flex: 1, fontSize: 18, fontWeight: "800" },
  meta: { fontSize: 15 },
  list: { gap: spacing.xs },
  subtitle: { fontSize: 16, fontWeight: "700" },
  check: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: MIN_TOUCH - 8 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  tick: { fontSize: 15, fontWeight: "900" },
  checkText: { flex: 1, fontSize: 16 },
  bullet: { fontSize: 16, lineHeight: 22 },
});
