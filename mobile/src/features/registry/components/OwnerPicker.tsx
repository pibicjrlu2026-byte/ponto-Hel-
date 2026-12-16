import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { userAdminRepository } from "@/features/userAdmin/data/userAdminRepository";
import { useDebounced } from "@/shared/hooks/useDebounced";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ListRow } from "@/shared/ui/ListRow";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { spacing } from "@/shared/ui/theme";

type Owner = { uid: string; name: string };

/** Só administração: liga o cadastro a uma conta de ponto que já existe. */
export function OwnerPicker({ owner, onChange }: { owner: Owner | null; onChange: (owner: Owner | null) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim());
  const q = usePagedQuery(term, (page) => userAdminRepository.list({ page, role: "company", search: term }), open);
  return (
    <View style={styles.box}>
      <ActionButton testID="conta-responsavel" label={owner ? `Conta responsável: ${owner.name}` : "Vincular a uma conta existente (opcional)"} onPress={() => setOpen(true)} />
      {owner ? <TextLink label="Remover vínculo" onPress={() => onChange(null)} /> : null}
      <BottomSheet visible={open} title="Conta responsável" onClose={() => setOpen(false)}>
        <Field label="Buscar por nome" value={search} onChangeText={setSearch} autoCorrect={false} />
        <ErrorText>{q.error ? "Não foi possível carregar as contas." : null}</ErrorText>
        {q.loading && !q.data ? <SkeletonList rows={3} /> : null}
        {q.data?.items.length === 0 ? <Body muted>Nenhuma conta de ponto encontrada.</Body> : null}
        {q.data?.items.map((u) => (
          <ListRow
            key={u.uid}
            title={u.point?.name || u.name}
            subtitle={u.point ? "Já tem ponto: os dados serão atualizados" : "Ainda sem ponto cadastrado"}
            action="Escolher"
            onPress={() => {
              onChange({ uid: u.uid, name: u.point?.name || u.name });
              setOpen(false);
            }}
          />
        ))}
        <PaginationControl page={q.page} pages={q.data?.pages ?? 1} onChange={q.setPage} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: spacing.xs } });
