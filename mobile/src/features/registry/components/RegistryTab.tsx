import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Chips } from "@/features/research/components/Chips";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ListRow } from "@/shared/ui/ListRow";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, Card, ErrorText, Field } from "@/shared/ui/Screen";
import { Segmented } from "@/shared/ui/Segmented";
import { TextLink } from "@/shared/ui/TextLink";
import { fontSize, usePalette } from "@/shared/ui/theme";
import { REGISTRY_FILTERS, STATUS_TEXT, type RegistryItem } from "../domain/registry";
import { usePendingRegistrations, useRegistry } from "../hooks/useRegistry";
import { PointSheet } from "./PointSheet";

/** O que o botão da linha faz, conforme o perfil e a situação. */
const actionFor = (item: RegistryItem, admin: boolean) => (!admin ? "Ver" : item.status === "pending" ? "Validar" : item.kind === "point" ? "Editar" : "Ver");

/** Lista única de pontos: a pesquisadora abre nos dela; a administração, em todos. */
export function RegistryTab({ admin, onReport }: { admin: boolean; onReport: (item: RegistryItem) => void }) {
  const p = usePalette();
  const router = useRouter();
  const r = useRegistry(admin ? "all" : "mine");
  const pending = usePendingRegistrations();
  const [open, setOpen] = useState<RegistryItem | null>(null);
  const counts = r.data?.counts;
  const waiting = pending.queued.filter((i) => !i.problem).length;
  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Pontos de acolhimento</Text>
      <ActionButton testID="novo-ponto" label="Cadastrar ponto" variant="primary" onPress={() => router.push("/pontos/novo")} />
      {waiting ? <Body muted>{waiting === 1 ? "1 cadastro aguardando internet para ser enviado." : `${waiting} cadastros aguardando internet para serem enviados.`}</Body> : null}
      {pending.queued.filter((i) => i.problem).map((i) => (
        <Card key={i.id} highlighted>
          <Body>{`${i.name} não foi enviado: ${i.problem}`}</Body>
          <ActionButton label="Corrigir" onPress={() => router.push({ pathname: "/pontos/novo", params: { rascunho: i.id } })} />
          <TextLink label="Descartar este cadastro" tone="danger" onPress={() => void pending.discard(i.id)} />
        </Card>
      ))}
      {admin ? null : <Segmented testID="escopo" options={[{ value: "mine", label: "Cadastrados por mim" }, { value: "all", label: "Todos" }]} value={r.scope} onChange={r.setScope} />}
      <Field testID="busca-pontos" label={admin ? "Buscar por nome, endereço ou CNPJ" : "Buscar por nome ou endereço"} value={r.search} onChangeText={r.setSearch} autoCorrect={false} />
      <Chips items={REGISTRY_FILTERS.map((f) => ({ id: f.id, label: counts ? `${f.label} (${counts[f.id]})` : f.label }))} value={r.filter} onChange={r.setFilter} />
      {r.error ? (
        <>
          <ErrorText>Não foi possível carregar os pontos.</ErrorText>
          <ActionButton label="Tentar de novo" onPress={() => void r.reload()} />
        </>
      ) : null}
      {!r.data && !r.error ? <SkeletonList rows={3} testID="registry-skeleton" /> : null}
      {r.data && !r.error && r.data.items.length === 0 ? <Body muted>{r.search || r.filter !== "todos" ? "Nenhum ponto encontrado com esses filtros." : r.scope === "mine" ? "Você ainda não cadastrou pontos." : "Nenhum ponto cadastrado."}</Body> : null}
      {r.error ? null : r.data?.items.map((i) => (
        <ListRow key={i.id} testID={`abrir-${i.id}`} title={i.name} subtitle={`${STATUS_TEXT[i.status]} • ${r.scope === "all" ? `por ${i.mine ? "você" : i.registeredBy}` : i.address}`} action={actionFor(i, admin)} onPress={() => setOpen(i)} />
      ))}
      <PaginationControl page={r.page} pages={r.data?.pages ?? 1} onChange={r.setPage} />
      {open ? <PointSheet key={open.id} item={open} admin={admin} onClose={() => setOpen(null)} onReport={(i) => { setOpen(null); onReport(i); }} /> : null}
    </>
  );
}

const styles = StyleSheet.create({ title: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 } });
