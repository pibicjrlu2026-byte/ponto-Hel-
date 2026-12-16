import { usePaged } from "@/shared/hooks/usePaged";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, ErrorText } from "@/shared/ui/Screen";
import { useIncomingAlerts } from "../hooks/useIncomingAlerts";
import { IncomingAlertCard } from "./IncomingAlertCard";

/** Alertas recebidos, para estabelecimentos e contatos (issues #39 e #40). */
export function IncomingAlertsList() {
  const { alerts, loading, error, repo } = useIncomingAlerts();
  const paged = usePaged(alerts);
  return (
    <>
      <Body muted>Os alertas aparecem aqui na hora.</Body>
      <ErrorText>{error}</ErrorText>
      {loading ? <SkeletonList rows={2} /> : null}
      {alerts.length === 0 && !loading && !error ? <Body muted>Nenhum alerta.</Body> : null}
      {paged.items.map((a) => (
        <IncomingAlertCard key={a.id} alert={a} repo={repo} />
      ))}
      <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
    </>
  );
}
