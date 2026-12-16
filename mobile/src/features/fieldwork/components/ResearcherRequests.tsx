import { useState } from "react";
import { usePaged } from "@/shared/hooks/usePaged";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { ActionButton } from "@/shared/ui/ActionButton";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { useResearchersAdmin } from "../hooks/useResearchersAdmin";

type Request = ReturnType<typeof useResearchersAdmin>["requests"][number];

/** Pedidos para ser pesquisadora. Sem pedido, não ocupa a tela; retirar o acesso é na edição da conta. */
export function ResearcherRequests() {
  const a = useResearchersAdmin();
  const paged = usePaged(a.requests);
  const [denying, setDenying] = useState<Request | null>(null);
  if (a.requests.length === 0 && !a.error) return null;
  return (
    <>
      <SectionTitle>Pedidos de acesso</SectionTitle>
      <ErrorText onDismiss={a.dismissError}>{a.error}</ErrorText>
      {paged.items.map((r) => (
        <Card key={r.uid}>
          <Body>{r.name}</Body>
          {r.school ? <Body muted>{r.school}</Body> : null}
          <ActionButton label={`Liberar ${r.name}`} variant="primary" onPress={() => void a.grant(r)} />
          <TextLink label="Recusar pedido" tone="danger" onPress={() => setDenying(r)} />
        </Card>
      ))}
      <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
      <ConfirmModal visible={denying !== null} tone="danger" title={`Recusar o pedido de ${denying?.name ?? ""}?`} message="A pessoa continua como usuária." confirmLabel="Recusar" onConfirm={() => { if (denying) void a.deny(denying); setDenying(null); }} onCancel={() => setDenying(null)} />
    </>
  );
}
