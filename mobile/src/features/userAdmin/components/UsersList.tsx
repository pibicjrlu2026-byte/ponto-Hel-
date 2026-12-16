import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { Chips } from "@/features/research/components/Chips";
import { useDebounced } from "@/shared/hooks/useDebounced";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ListRow } from "@/shared/ui/ListRow";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { usePalette } from "@/shared/ui/theme";
import { userAdminRepository } from "../data/userAdminRepository";
import { errorText } from "../domain/accessCode";
import { accessLabel, USER_FILTERS, type AdminUser, type UserFilter } from "../domain/users";
import { UserEditor } from "./UserEditor";

/** Contas pessoais: busca e filtros no servidor, linhas simples e a folha de edição. */
export function UsersList() {
  const p = usePalette();
  const { user } = useAuth();
  const [filter, setFilter] = useState<UserFilter>("todas");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<AdminUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const term = useDebounced(search.trim());
  const q = usePagedQuery(`${filter}|${term}`, (page) => userAdminRepository.list({ page, role: "user", filter, search: term }));
  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Usuárias</Text>
      <Field testID="busca-contas" label="Buscar por nome" value={search} onChangeText={setSearch} autoCorrect={false} />
      <Chips items={USER_FILTERS} value={filter} onChange={setFilter} />
      {notice ? <View accessibilityLiveRegion="polite"><Body>{`✓ ${notice}`}</Body></View> : null}
      {!q.data && !q.error ? <SkeletonList rows={3} testID="users-skeleton" /> : null}
      {q.error ? (
        <>
          <ErrorText>{errorText(q.error, "Não foi possível carregar as contas.")}</ErrorText>
          <ActionButton label="Tentar de novo" onPress={() => void q.reload()} />
        </>
      ) : null}
      {q.data?.items.length === 0 && !q.error ? <Body muted>Nenhuma conta encontrada.</Body> : null}
      {q.error ? null : q.data?.items.map((u) => (
        <ListRow key={u.uid} testID={`editar-${u.uid}`} title={u.name || "Conta sem nome"} subtitle={`${accessLabel(u)} • ${u.disabled ? "Desativada" : "Ativa"}`} action="Editar" onPress={() => { setNotice(null); setOpen(u); }} />
      ))}
      <PaginationControl page={q.page} pages={q.data?.pages ?? 1} onChange={q.setPage} />
      {open ? <UserEditor key={open.uid} u={open} self={open.uid === user?.uid} onClose={() => setOpen(null)} onSaved={(message) => { setOpen(null); setNotice(message); void q.reload(); }} /> : null}
    </>
  );
}

const styles = StyleSheet.create({ title: { fontSize: 28, fontWeight: "800", letterSpacing: -0.3 } });
