import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { Body, ErrorText, Field, Screen } from "@/components/Screen";
import { updateAlert, watchIncomingAlerts, type IncomingAlert } from "@/lib/alerts";
import { openWalkingNavigation } from "@/lib/navigation";
import { usePalette } from "@/lib/theme";
import { useAuth } from "@/providers/AuthProvider";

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
  const [busy, setBusy] = useState(false);
  const when = alert.createdAt ? alert.createdAt.toLocaleString("pt-BR") : "agora";

  async function set(status: IncomingAlert["status"], withOutcome?: string) {
    setBusy(true);
    try {
      await updateAlert(alert.id, status, withOutcome);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.card, { borderColor: alert.status === "open" ? palette.emergency : palette.border, backgroundColor: palette.surface }]}>
      <Text style={[styles.title, { color: palette.text }]}>{alert.fromName} pediu ajuda</Text>
      <Text style={{ color: palette.muted }}>{when} · {STATUS_LABEL[alert.status]}</Text>
      {alert.lat !== null && alert.lng !== null ? (
        <ActionButton label="Ver onde ela está" background={palette.primary} color={palette.onPrimary} onPress={() => void openWalkingNavigation({ latitude: alert.lat!, longitude: alert.lng! })} />
      ) : null}
      {alert.status === "open" && (
        <ActionButton label="Estou atendendo" busy={busy} busyLabel="Salvando…" background={palette.surface} color={palette.text} onPress={() => void set("acknowledged")} />
      )}
      {alert.status !== "closed" && (
        <>
          <Field label="Desfecho do atendimento" value={outcome} onChangeText={setOutcome} multiline maxLength={500} />
          <ActionButton label="Encerrar atendimento" busy={busy} busyLabel="Salvando…" background={palette.surface} color={palette.text} onPress={() => void set("closed", outcome)} />
        </>
      )}
      {alert.status === "closed" && alert.outcome ? <Body muted>{alert.outcome}</Body> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: 16, padding: 14, gap: 8 },
  title: { fontSize: 18, fontWeight: "700" },
});
