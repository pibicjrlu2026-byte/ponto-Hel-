import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/ui/components/ActionButton";
import { Body, ErrorText, Field, Screen } from "@/ui/components/Screen";
import { acknowledgeAlert, closeAlert, watchIncomingAlerts, type IncomingAlert } from "@/data/alerts";
import { OUTCOME_TYPES, type OutcomeType } from "@/domain/models";
import { openInMapsApp } from "@/services/navigation";
import { usePalette } from "@/ui/theme";
import { useAuth } from "@/ui/providers/AuthProvider";

const STATUS_LABEL = { open: "Novo", acknowledged: "Em atendimento", closed: "Encerrado" } as const;

/** Alertas recebidos em tempo real, para estabelecimentos e contatos (issues #39 e #40). */
export default function AlertasScreen() {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<IncomingAlert[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return watchIncomingAlerts(user.uid, setAlerts, () => setError("Não foi possível carregar os alertas."));
  }, [user]);

  return (
    <Screen title="Alertas recebidos">
      <Body muted>Os alertas aparecem aqui assim que chegam, enquanto o app estiver aberto.</Body>
      <ErrorText>{error}</ErrorText>
      {alerts.length === 0 && !error ? <Body muted>Nenhum alerta.</Body> : null}
      {alerts.map((a) => <AlertCard key={a.id} alert={a} />)}
    </Screen>
  );
}

function AlertCard({ alert }: { alert: IncomingAlert }) {
  const palette = usePalette();
  const [outcome, setOutcome] = useState(alert.outcome ?? "");
  const [outcomeType, setOutcomeType] = useState<OutcomeType | null>(alert.outcomeType);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const when = alert.createdAt ? alert.createdAt.toLocaleString("pt-BR") : "agora";

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch {
      setError("Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.card, { borderColor: alert.status === "open" ? palette.emergency : palette.border, backgroundColor: palette.surface }]}>
      <Text style={[styles.title, { color: palette.text }]}>{alert.fromName} pediu ajuda</Text>
      <Text style={{ color: palette.muted }}>{when} · {STATUS_LABEL[alert.status]}</Text>
      {alert.lat != null && alert.lng != null ? (
        <ActionButton
          label="Ver onde ela está"
          background={palette.primary}
          color={palette.onPrimary}
          onPress={() =>
            void openInMapsApp({ latitude: alert.lat!, longitude: alert.lng! }, alert.fromName).then((ok) => {
              if (!ok) setError("Nenhum app de mapas abriu neste celular.");
            })
          }
        />
      ) : null}
      {alert.status === "open" && (
        <ActionButton label="Estou atendendo" busy={busy} busyLabel="Salvando…" background={palette.surface} color={palette.text} onPress={() => void run(() => acknowledgeAlert(alert.id))} />
      )}
      {alert.status !== "closed" && (
        <>
          <Body muted>Como terminou o atendimento?</Body>
          {(Object.keys(OUTCOME_TYPES) as OutcomeType[]).map((t) => (
            <ActionButton
              key={t}
              label={OUTCOME_TYPES[t]}
              background={outcomeType === t ? palette.primary : palette.surface}
              color={outcomeType === t ? palette.onPrimary : palette.text}
              accessibilityRole="radio"
              accessibilityState={{ selected: outcomeType === t }}
              onPress={() => setOutcomeType(t)}
            />
          ))}
          <Field label="Observações (opcional)" value={outcome} onChangeText={setOutcome} multiline maxLength={500} />
          <ErrorText>{error}</ErrorText>
          <ActionButton
            label="Encerrar atendimento"
            busy={busy}
            busyLabel="Salvando…"
            disabled={!outcomeType}
            background={palette.surface}
            color={palette.text}
            onPress={() => outcomeType && void run(() => closeAlert(alert.id, outcomeType, outcome))}
          />
        </>
      )}
      {alert.status === "closed" && alert.outcomeType ? <Body>{OUTCOME_TYPES[alert.outcomeType]}</Body> : null}
      {alert.status === "closed" && alert.outcome ? <Body muted>{alert.outcome}</Body> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: 16, padding: 14, gap: 8 },
  title: { fontSize: 18, fontWeight: "700" },
});
