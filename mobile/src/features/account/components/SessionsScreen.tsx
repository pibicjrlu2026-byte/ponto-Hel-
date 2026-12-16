import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { usePaged } from "@/shared/hooks/usePaged";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, Card, ErrorText, Screen } from "@/shared/ui/Screen";
import { EmptyState, ErrorState } from "@/shared/ui/StatePanel";
import { showToast } from "@/shared/ui/toast";
import { spacing, usePalette } from "@/shared/ui/theme";
import { sessionsRepository, type AccountSession } from "../data/sessionsRepository";
import { useAccountActions } from "../hooks/useAccountActions";

const WHEN = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** Aparelhos em que a conta está aberta, com a opção de encerrar um ou todos. */
export function SessionsScreen() {
  const p = usePalette();
  const actions = useAccountActions();
  const [sessions, setSessions] = useState<AccountSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<AccountSession | "all" | null>(null);
  const paged = usePaged(sessions ?? []);
  const load = useCallback(async () => {
    try {
      setSessions(await sessionsRepository.list());
      setError(null);
    } catch {
      setError("Não foi possível carregar os aparelhos.");
    }
  }, []);
  useEffect(() => void load(), [load]);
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
      <Body muted>Não reconhece algum? Encerre o acesso e troque a senha.</Body>
      {error && !sessions ? <ErrorState title={error} onRetry={() => void load()} /> : <ErrorText>{error}</ErrorText>}
      {!sessions && !error ? <SkeletonList rows={2} /> : null}
      {sessions?.length === 0 ? <EmptyState title="Nenhum aparelho registrado ainda" /> : null}
      {paged.items.map((s) => (
        <Card key={s.id} raised>
          <View style={styles.row}>
            <View style={styles.copy}>
              <Text style={[styles.name, { color: p.text }]}>{s.label}</Text>
              <Text style={{ color: s.current ? p.success : p.muted }}>{s.current ? "Este aparelho" : `Último acesso ${WHEN.format(new Date(s.lastSeenAt))}`}</Text>
            </View>
            <ActionButton testID={`encerrar-${s.id}`} label={s.current ? "Sair" : "Encerrar"} variant="danger" onPress={() => setTarget(s)} />
          </View>
        </Card>
      ))}
      <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
      {sessions && sessions.length > 1 ? <ActionButton testID="encerrar-todos" label="Sair de todos os aparelhos" variant="danger" onPress={() => setTarget("all")} /> : null}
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

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  copy: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "700" },
});
