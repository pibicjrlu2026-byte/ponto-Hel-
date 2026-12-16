import * as Crypto from "expo-crypto";
import { useRef, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { DocumentId, formatDocument } from "@/features/auth/domain/documentId";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ListRow } from "@/shared/ui/ListRow";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { ConfirmationPanel } from "@/shared/ui/ConfirmationPanel";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { Segmented } from "@/shared/ui/Segmented";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { EmptyState, ErrorState } from "@/shared/ui/StatePanel";
import { showToast } from "@/shared/ui/toast";
import { usePalette } from "@/shared/ui/theme";
import { AccessCodeSheet, CodeReveal } from "./AccessCodeSheet";
import { userAdminRepository, type AccessCodeRecord, type AccessCodeType } from "../data/userAdminRepository";
import { CODE_STATE, codeFacts, errorText } from "../domain/accessCode";

const DATE_TIME = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const TYPE_LABEL: Record<AccessCodeType, string> = { researcher: "Pesquisadora", admin: "Administração" };

/** Emissão, cópia, compartilhamento, cancelamento e histórico dos códigos de acesso. */
export function AccessCodes() {
  const p = usePalette();
  const [type, setType] = useState<AccessCodeType>("researcher");
  const [cpf, setCpf] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [canceling, setCanceling] = useState<AccessCodeRecord | null>(null);
  const [current, setCurrent] = useState<{ id: string; type: AccessCodeType; code: string; expiresAt: string; suffix: string | null } | null>(null);
  const [opened, setOpened] = useState<AccessCodeRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const issueKey = useRef<{ scope: string; key: string } | null>(null);
  const [list, setList] = useState<"gerados" | "usados">("gerados");
  const used = list === "usados";
  const q = usePagedQuery(`${type}|${list}`, (page) => userAdminRepository.accessCodes({ page, type, used }));

  // A lista atualizada manda: se alguém usar o código com o modal aberto, ele deixa de aparecer.
  const shown = opened ? (q.data?.items.find((c) => c.id === opened.id) ?? opened) : null;
  const open = (c: AccessCodeRecord) => {
    setOpened(c);
    void q.reload();
  };

  const issue = useGuardedAction(async () => {
    const document = type === "admin" ? DocumentId.parse(cpf, ["cpf"]) : null;
    setConfirming(false);
    if (type === "admin" && !document) return setError("Informe um CPF válido.");
    try {
      // Mesmo pedido repetido depois de uma falha usa a mesma chave: não gera dois códigos.
      const scope = `${type}:${document?.digits ?? ""}`;
      if (issueKey.current?.scope !== scope) issueKey.current = { scope, key: Crypto.randomUUID() };
      const result = document ? await userAdminRepository.issueAdminInvite(document.digits, issueKey.current.key) : await userAdminRepository.issueResearcherCode(issueKey.current.key);
      issueKey.current = null;
      setCurrent({ ...result, type, suffix: document?.digits.slice(-4) ?? null });
      setCpf("");
      setError(null);
      await q.reload();
    } catch (e) {
      setError(errorText(e, "Não foi possível gerar o código."));
    }
  });

  const revoke = useGuardedAction(async () => {
    if (!canceling) return;
    try {
      await userAdminRepository.revokeAccessCode(canceling.type, canceling.id);
      if (current?.id === canceling.id) setCurrent(null);
      showToast("Código cancelado.");
      setError(null);
      await q.reload();
    } catch (e) {
      setError(errorText(e, "Não foi possível cancelar o código."));
    }
    setCanceling(null);
  });

  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Códigos de acesso</Text>
      <Segmented testID="tipo-codigo-acesso" options={[{ value: "researcher", label: "Pesquisadora" }, { value: "admin", label: "Administração" }]} value={type} onChange={(v) => { setType(v); setError(null); }} />
      {type === "admin" ? <Field testID="cpf-convite-admin" label="CPF da pessoa" value={cpf} onChangeText={(v) => setCpf(formatDocument(v, ["cpf"]))} keyboardType="number-pad" maxLength={14} /> : null}
      <ErrorText onDismiss={() => setError(null)}>{error}</ErrorText>
      <ActionButton testID="emitir-codigo-acesso" label="Gerar código" variant="primary" disabled={type === "admin" && !cpf.trim()} busy={issue.isRunning} busyLabel="Gerando…" onPress={() => setConfirming(true)} />
      {current ? (
        <ConfirmationPanel testID="access-code-confirmation" title={`Código de ${TYPE_LABEL[current.type]} pronto`} message={`Uso único, válido até ${DATE_TIME.format(new Date(current.expiresAt))}.${current.suffix ? ` Só serve para o CPF final ${current.suffix}.` : ""}`}>
          <CodeReveal code={current} value={current.code} />
        </ConfirmationPanel>
      ) : null}

      <SectionTitle>{`Códigos de ${TYPE_LABEL[type]}`}</SectionTitle>
      <Segmented testID="lista-codigos" options={[{ value: "gerados", label: "Gerados" }, { value: "usados", label: "Usados" }]} value={list} onChange={setList} />
      {!q.data && !q.error ? <SkeletonList rows={3} testID="access-codes-skeleton" /> : null}
      {q.error ? (
        <ErrorState title="Não foi possível carregar os códigos." onRetry={() => void q.reload()} />
      ) : null}
      {q.data?.items.length === 0 ? <EmptyState title={used ? "Nenhum código usado" : "Nenhum código gerado"} message={used ? "Quando alguém entrar com um código, ele aparece aqui." : "Os códigos que você gerar aparecem aqui."} /> : null}
      {q.error || q.loading && q.data?.items.some((c) => c.type !== type || (c.state === "redeemed") !== used) ? null : q.data?.items.map((c) => (
        <ListRow key={`${c.type}-${c.id}`} testID={`ver-codigo-${c.id}`} title={codeFacts(c)[0]!} subtitle={codeFacts(c)[1] ?? ""} badge={<StatusBadge {...CODE_STATE[c.state]} />} action="Ver" onPress={() => open(c)} />
      ))}
      <PaginationControl page={q.page} pages={q.data?.pages ?? 1} onChange={q.setPage} />

      {shown ? <AccessCodeSheet code={shown} onClose={() => setOpened(null)} onCancelCode={() => { setOpened(null); setCanceling(shown); }} /> : null}
      <ConfirmModal
        testID="confirm-issue-access-code"
        visible={confirming}
        title={`Gerar código de ${TYPE_LABEL[type]}?`}
        message={type === "researcher" ? "Pode ser usado uma vez e vence em sete dias." : "Fica preso a este CPF, pode ser usado uma vez e vence em 24 horas."}
        confirmLabel="Gerar código"
        busy={issue.isRunning}
        busyLabel="Gerando…"
        onConfirm={() => void issue.trigger()}
        onCancel={() => setConfirming(false)}
      />
      <ConfirmModal
        testID="confirm-revoke-access-code"
        visible={canceling !== null}
        tone="danger"
        title="Cancelar este código?"
        message="Ele deixa de funcionar na hora."
        confirmLabel="Cancelar código"
        busy={revoke.isRunning}
        busyLabel="Cancelando…"
        onConfirm={() => void revoke.trigger()}
        onCancel={() => setCanceling(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.3 },
});
