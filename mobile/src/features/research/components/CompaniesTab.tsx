import { useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { PointReview } from "@/features/admin/components/PointReviewCard";
import { ACCREDITATION_CRITERIA } from "@/features/admin/domain/criteria";
import { REASON_MAX_LENGTH } from "@/features/admin/domain/decision";
import { usePointReview } from "@/features/admin/hooks/usePointReview";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { ActionButton } from "@/shared/ui/ActionButton";
import { noSelect } from "@/shared/ui/noSelect";
import { Body, Card, ErrorText, Field } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";
import { COMPANY_FILTERS, filterCompanies, formatCnpj, type Company, type CompanyFilter } from "../domain/companies";
import type { useCompanies } from "../hooks/useCompanies";
import { Chips } from "./Chips";
import { StatusBadge } from "./StatusBadge";

/**
 * Desativar ou reativar um ponto numa janela própria, sem dúvida do que está
 * acontecendo: desativar pede o motivo (o ponto recebe); reativar pede o
 * checklist de credenciamento.
 */
function StatusModal({ c, visible, onClose, onDecided }: { c: Company; visible: boolean; onClose: () => void; onDecided: () => void }) {
  const r = usePointReview(c, () => {
    onClose();
    onDecided();
  });
  const deactivate = c.status === "liberado";
  return (
    <ConfirmModal
      testID={`status-${c.id}`}
      visible={visible}
      tone={deactivate ? "danger" : "primary"}
      title={deactivate ? `Desativar ${c.name}?` : `Reativar ${c.name}?`}
      message={
        deactivate
          ? "O ponto sai do mapa na hora e deixa de receber alertas. A equipe responsável é avisada com o motivo abaixo."
          : "O ponto volta ao mapa e a receber alertas. Confira os critérios de credenciamento."
      }
      confirmLabel={deactivate ? "Desativar ponto" : "Reativar ponto"}
      busy={r.decide.isRunning}
      busyLabel="Salvando…"
      confirmDisabled={deactivate ? !r.reason.trim() : r.criteria.length === 0}
      onConfirm={() => void r.decide.trigger(deactivate ? "bloqueado" : "liberado")}
      onCancel={onClose}
    >
      {deactivate ? (
        <Field testID={`motivo-${c.id}`} label="Motivo (obrigatório; fica no histórico)" value={r.reason} onChangeText={r.setReason} maxLength={REASON_MAX_LENGTH} multiline />
      ) : (
        ACCREDITATION_CRITERIA.map((k) => {
          const checked = r.criteria.includes(k.id);
          return <ActionButton key={k.id} label={`${checked ? "✓ " : ""}${k.label}`} accessibilityRole="checkbox" accessibilityState={{ checked }} selected={checked} onPress={() => r.toggle(k.id)} />;
        })
      )}
      <ErrorText>{r.error}</ErrorText>
    </ConfirmModal>
  );
}

function CompanyCard({ c, onDecided, onDetails, isAdmin }: { c: Company; onDecided: () => void; onDetails: () => void; isAdmin: boolean }) {
  const p = usePalette();
  const [reviewing, setReviewing] = useState(false);
  const [changing, setChanging] = useState(false);
  const active = c.status === "liberado";
  return (
    <Card raised>
      <View style={styles.top}>
        <View style={styles.grow}>
          <Text style={[styles.name, { color: p.text }]}>{c.name}</Text>
          <Text style={[styles.cnpj, { color: p.muted }]}>{c.cnpj ? `CNPJ ${formatCnpj(c.cnpj)}` : "CNPJ não informado"}</Text>
        </View>
        <StatusBadge status={c.status} />
      </View>
      <View style={styles.row}>
          {isAdmin ? (
            c.status === "pending" ? (
              <Pressable onPress={() => setReviewing((r) => !r)} style={[styles.small, noSelect, { borderColor: p.border }]}>
                <Text selectable={false} style={[styles.smallText, { color: p.text }]}>Validar</Text>
              </Pressable>
            ) : (
              <Pressable
                testID={`toggle-${c.id}`}
                accessibilityRole="button"
                accessibilityLabel={active ? `Desativar ${c.name}` : `Reativar ${c.name}`}
                onPress={() => setChanging(true)}
                style={[styles.small, noSelect, { borderColor: active ? p.danger : p.success, backgroundColor: active ? p.dangerSurface : p.successSurface }]}
              >
                <Text selectable={false} style={[styles.smallText, { color: active ? p.danger : p.success }]}>{active ? "Desativar ponto" : "Reativar ponto"}</Text>
              </Pressable>
            )
          ) : null}
        <View style={styles.grow} />
        {isAdmin ? (
          <Pressable onPress={onDetails} style={[styles.small, noSelect, { borderColor: p.border }]}>
            <Text selectable={false} style={[styles.smallText, { color: p.text }]}>Ver detalhes</Text>
          </Pressable>
        ) : null}
      </View>
      {isAdmin && reviewing ? (
        <>
          <PointReview point={c} onDecided={() => { setReviewing(false); onDecided(); }} />
          <TextLink label="Fechar" onPress={() => setReviewing(false)} />
        </>
      ) : null}
      {isAdmin && changing ? <StatusModal c={c} visible onClose={() => setChanging(false)} onDecided={onDecided} /> : null}
    </Card>
  );
}

/** 01. Auditoria de pontos de acolhimento: busca, filtros, ativar/desativar e validar. */
export function CompaniesTab({ data, onDetails, isAdmin = false }: { data: ReturnType<typeof useCompanies>; onDetails: (id: string) => void; isAdmin?: boolean }) {
  const router = useRouter();
  const p = usePalette();
  const [filter, setFilter] = useState<CompanyFilter>("todos");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [, setCounts] = useState<NonNullable<ReturnType<typeof useCompanies>["counts"]>>();
  const [search, setSearch] = useState("");
  const list = data.companies ?? [];
  const status = filter === "todos" ? undefined : ({ pendentes: "pending", ativos: "liberado", bloqueados: "bloqueado" } as const)[filter];
  useEffect(() => { void data.reload(page, status, setPages, setCounts); }, [page, status, data.reload]);
  const reloadCurrent = () => data.reload(page, status, setPages, setCounts);
  const shown = filterCompanies(list, filter, search);
  return (
    <>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Auditoria de pesquisa</Text>
        <Pressable testID="nova-visita" accessibilityRole="button" accessibilityLabel={isAdmin ? "Cadastrar ponto de acolhimento" : "Registrar ponto de acolhimento"} onPress={() => router.push(isAdmin ? "/empresas/nova" : "/coleta/nova")} style={[styles.new, noSelect, { backgroundColor: p.primary }]}>
          <Plus color={p.onPrimary} size={18} />
        <Text selectable={false} style={[styles.newText, { color: p.onPrimary }]}>{isAdmin ? "Cadastrar" : "Nova"}</Text>
        </Pressable>
      </View>
      <Field label="Buscar por CNPJ ou nome" value={search} onChangeText={setSearch} autoCorrect={false} testID="busca-empresas" />
      <Chips items={COMPANY_FILTERS} value={filter} onChange={(value) => { setPage(1); setFilter(value); }} />
      <ErrorText onDismiss={data.dismissError}>{data.error}</ErrorText>
      {data.companies === null && !data.error ? <SkeletonList rows={3} testID="companies-skeleton" /> : null}
      {data.companies && shown.length === 0 ? <Body muted>Nenhum ponto de acolhimento encontrado.</Body> : null}
      {shown.map((c) => (
        <CompanyCard key={c.id} c={c} isAdmin={isAdmin} onDecided={() => void reloadCurrent()} onDetails={() => onDetails(c.id)} />
      ))}
      <PaginationControl page={page} pages={pages} onChange={setPage} />
      <ActionButton label="Coleta em campo (pontos)" onPress={() => router.push("/coleta")} />
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  title: { flex: 1, fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 },
  new: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: radius.pill, paddingHorizontal: spacing.md, minHeight: 40 },
  newText: { fontWeight: "800", fontSize: 15 },
  top: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  grow: { flex: 1 },
  name: { fontSize: 17, fontWeight: "800" },
  cnpj: { fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center" },
  small: { borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  smallText: { fontSize: 14, fontWeight: "700" },
});
