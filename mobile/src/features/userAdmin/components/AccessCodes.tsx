import * as Clipboard from "expo-clipboard";
import * as Crypto from "expo-crypto";
import { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { DocumentId, formatDocument } from "@/features/auth/domain/documentId";
import { API_URL } from "@/shared/config/env";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { ConfirmationPanel } from "@/shared/ui/ConfirmationPanel";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, Card, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { Segmented } from "@/shared/ui/Segmented";
import { shareText } from "@/shared/ui/shareText";
import { EmptyState, ErrorState } from "@/shared/ui/StatePanel";
import { showToast } from "@/shared/ui/toast";
import { TextLink } from "@/shared/ui/TextLink";
import { spacing, usePalette } from "@/shared/ui/theme";
import { userAdminRepository, type AccessCodeRecord, type AccessCodeType } from "../data/userAdminRepository";
import { accessCodeMessage, errorText } from "../domain/accessCode";

const DATE_TIME = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const TYPE_LABEL: Record<AccessCodeType, string> = { researcher: "Pesquisadora", admin: "Administração" };
const STATE_LABEL: Record<AccessCodeRecord["state"], string> = { issued: "Disponível", redeemed: "Usado", revoked: "Cancelado", expired: "Expirado" };

type Feedback = { id: string; text: string };

/** Copiar leva só o código; compartilhar leva a mensagem pronta. As duas respondem na tela. */
function CodeActions({ code, value, feedback, onFeedback, onError }: { code: Pick<AccessCodeRecord, "id" | "type" | "expiresAt">; value: string; feedback: Feedback | null; onFeedback: (f: Feedback) => void; onError: (message: string) => void }) {
  const copy = useGuardedAction(async () => {
    try {
      await Clipboard.setStringAsync(value, { android: { isSensitive: true } });
      onFeedback({ id: code.id, text: "Código copiado." });
    } catch (e) {
      onError(errorText(e, "Não foi possível copiar o código."));
    }
  });
  const share = useGuardedAction(async () => {
    try {
      // O modo vem do próprio código, não do tipo escolhido no formulário.
      const how = await shareText("Código de acesso ao Ponto Helô", accessCodeMessage({ code: value, type: code.type, expiresAt: code.expiresAt, homeUrl: `${API_URL}/` }));
      if (how !== "dismissed") onFeedback({ id: code.id, text: how === "shared" ? "Código compartilhado." : "Este navegador não compartilha direto: a mensagem pronta foi copiada." });
    } catch (e) {
      onError(errorText(e, "Não foi possível compartilhar o código."));
    }
  });
  return (
    <View style={styles.box}>
      <View style={styles.actions}>
        <View style={styles.grow}><ActionButton testID={`copiar-${code.id}`} label="Copiar código" busy={copy.isRunning} onPress={() => void copy.trigger()} /></View>
        <View style={styles.grow}><ActionButton testID={`compartilhar-${code.id}`} label="Compartilhar" variant="primary" busy={share.isRunning} onPress={() => void share.trigger()} /></View>
      </View>
      {feedback?.id === code.id ? <View accessibilityLiveRegion="polite"><Body>{`✓ ${feedback.text}`}</Body></View> : null}
    </View>
  );
}

/** Emissão, cópia, compartilhamento, cancelamento e histórico dos códigos de acesso. */
export function AccessCodes() {
  const p = usePalette();
  const [type, setType] = useState<AccessCodeType>("researcher");
  const [cpf, setCpf] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [canceling, setCanceling] = useState<AccessCodeRecord | null>(null);
  const [current, setCurrent] = useState<{ id: string; type: AccessCodeType; code: string; expiresAt: string; suffix: string | null } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const issueKey = useRef<{ scope: string; key: string } | null>(null);
  const q = usePagedQuery("codes", (page) => userAdminRepository.accessCodes(page, 5));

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
      setFeedback(null);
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
          <Text selectable accessibilityLabel={`Código ${current.code.split("").join(" ")}`} style={[styles.code, { color: p.text }]}>{current.code}</Text>
          <CodeActions code={current} value={current.code} feedback={feedback} onFeedback={setFeedback} onError={setError} />
        </ConfirmationPanel>
      ) : null}

      <SectionTitle>Códigos gerados</SectionTitle>
      {!q.data && !q.error ? <SkeletonList rows={3} testID="access-codes-skeleton" /> : null}
      {q.error ? (
        <ErrorState title="Não foi possível carregar os códigos." onRetry={() => void q.reload()} />
      ) : null}
      {q.data?.items.length === 0 ? <EmptyState title="Nenhum código gerado" message="Os códigos que você gerar aparecem aqui." /> : null}
      {q.error ? null : q.data?.items.map((c) => (
        <Card key={`${c.type}-${c.id}`} raised>
          <Text style={[styles.name, { color: p.text }]}>{`${TYPE_LABEL[c.type]} · ${STATE_LABEL[c.state]}`}</Text>
          {c.state === "redeemed" ? (
            <Body muted>{`Usado por ${c.redeemedByName || "conta sem nome"}${c.redeemedAt ? ` em ${DATE_TIME.format(new Date(c.redeemedAt))}` : ""}`}</Body>
          ) : (
            <Body muted>{`Gerado em ${DATE_TIME.format(new Date(c.createdAt))} · vence em ${DATE_TIME.format(new Date(c.expiresAt))}`}</Body>
          )}
          {c.state === "issued" && c.shareCode && c.id !== current?.id ? <CodeActions code={c} value={c.shareCode} feedback={feedback} onFeedback={setFeedback} onError={setError} /> : null}
          {c.state === "issued" ? <TextLink testID={`cancelar-codigo-${c.id}`} label="Cancelar código" tone="danger" onPress={() => setCanceling(c)} /> : null}
        </Card>
      ))}
      <PaginationControl page={q.page} pages={q.data?.pages ?? 1} onChange={q.setPage} />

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
  box: { gap: spacing.xs },
  actions: { flexDirection: "row", gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: "700" },
  code: { fontSize: 22, fontWeight: "800", letterSpacing: 1.5, textAlign: "center", paddingVertical: spacing.sm },
});
