import { Body, ErrorText } from "@/shared/ui/Screen";
import { useIncomingAlerts } from "../hooks/useIncomingAlerts";
import { IncomingAlertCard } from "./IncomingAlertCard";

/** Alertas recebidos, para estabelecimentos e contatos (issues #39 e #40). */
export function IncomingAlertsList() {
  const { alerts, error, repo } = useIncomingAlerts();
  return (
    <>
      <Body muted>Os alertas aparecem aqui assim que chegam, enquanto o app estiver aberto.</Body>
      <ErrorText>{error}</ErrorText>
      {alerts.length === 0 && !error ? <Body muted>Nenhum alerta.</Body> : null}
      {alerts.map((a) => (
        <IncomingAlertCard key={a.id} alert={a} repo={repo} />
      ))}
    </>
  );
}
