import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { usePaged } from "@/shared/hooks/usePaged";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { ListRow } from "@/shared/ui/ListRow";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, ErrorText, Screen } from "@/shared/ui/Screen";
import { Segmented } from "@/shared/ui/Segmented";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { EmptyState, ErrorState } from "@/shared/ui/StatePanel";
import { showToast } from "@/shared/ui/toast";
import { useLoginDocument } from "../hooks/useLoginDocument";
import { sessionsRepository, type AccountSession } from "../data/sessionsRepository";
import { useAccountActions } from "../hooks/useAccountActions";

const WHEN = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const when = (iso: string) => WHEN.format(new Date(iso));

/** Aparelhos em que a conta está aberta (dá para encerrar um ou todos) e o histórico dos que já saíram. */
export function SessionsScreen() {
  const { user, profile } = useAuth();
  const uid = user?.uid;
  const document = useLoginDocument();
  const actions = useAccountActions();
  const [sessions, setSessions] = useState<Awaited<ReturnType<typeof sessionsRepository.list>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<AccountSession | "all" | null>(null);
  const [view, setView] = useState<"conectados" | "historico">("conectados");
  const active = usePaged(sessions?.active ?? []);
  const history = usePaged(sessions?.history ?? []);
  const load = useCallback(async () => {
    try {
      setSessions(await sessionsRepository.list());
      setError(null);
    } catch {
      setError("Não foi possível carregar os aparelhos.");
    }
  }, []);
  // Trocou de conta: a lista anterior sai antes de a nova chegar.
  useEffect(() => {
    setSessions(null);
    if (uid) void load();
  }, [load, uid]);
  const end = useGuardedAction(async () => {
    if (!target) return;
    try {
      await (target === "all" ? sessionsRepository.endAll() : sessionsRepository.end(target.id));
      if (target === "all" || target.current) await actions.logout.trigger();
      else {
        await load();
        showToast("Acesso encerrado.");
      }
    } catch {
      setError("Não foi possível encerrar agora. Tente de novo.");
    } finally {
      setTarget(null);
    }
  });
  return (
    <Screen title="Aparelhos conectados">
      <Body>{[profile?.name, document.value && `${document.label} ${document.value}`].filter(Boolean).join(" · ")}</Body>
      <Body muted>Só aparecem os acessos desta conta. Não reconhece algum? Encerre o acesso e troque a senha.</Body>
      <Segmented testID="acessos" options={[{ value: "conectados", label: "Conectados" }, { value: "historico", label: "Histórico de acesso" }]} value={view} onChange={setView} />
      {error && !sessions ? <ErrorState title={error} onRetry={() => void load()} /> : <ErrorText>{error}</ErrorText>}
      {!sessions && !error ? <SkeletonList rows={2} /> : null}
      {sessions && view === "conectados" ? (
        <>
          {sessions.active.length === 0 ? <EmptyState title="Nenhum aparelho conectado" /> : null}
          {active.items.map((s) => (
            <ListRow key={s.id} testID={`encerrar-${s.id}`} title={s.label} subtitle={`Último acesso ${when(s.lastSeenAt)}`} badge={s.current ? <StatusBadge text="Este aparelho" tone="success" /> : undefined} action={s.current ? "Sair" : "Encerrar"} onPress={() => setTarget(s)} />
          ))}
          <PaginationControl page={active.page} pages={active.pages} onChange={active.setPage} />
          {sessions.active.length > 1 ? <ActionButton testID="encerrar-todos" label="Sair de todos os aparelhos" variant="danger" onPress={() => setTarget("all")} /> : null}
        </>
      ) : null}
      {sessions && view === "historico" ? (
        <>
          {sessions.history.length === 0 ? <EmptyState title="Nenhum acesso encerrado" message="Quando você sair de um aparelho, ele aparece aqui por 90 dias." /> : null}
          {history.items.map((s) => (
            <ListRow key={s.id} testID={`acesso-${s.id}`} title={s.label} subtitle={`Entrou em ${when(s.createdAt)} • saiu em ${when(s.endedAt)}`} badge={<StatusBadge text="Deslogado" tone="neutral" />} />
          ))}
          <PaginationControl page={history.page} pages={history.pages} onChange={history.setPage} />
        </>
      ) : null}
      <ConfirmModal
        testID="confirm-encerrar"
        visible={target !== null}
        tone="danger"
        title={target === "all" ? "Sair de todos os aparelhos?" : "Encerrar este acesso?"}
        message={target === "all" ? "Todos os aparelhos, inclusive este, vão pedir a senha de novo. Pode levar até 1 hora para valer em todos." : "O aparelho sai da conta na próxima vez que o app for aberto com internet."}
        confirmLabel={target === "all" ? "Sair de todos" : "Encerrar acesso"}
        busy={end.isRunning}
        busyLabel="Encerrando…"
        onConfirm={() => void end.trigger()}
        onCancel={() => setTarget(null)}
      />
    </Screen>
  );
}
