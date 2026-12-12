import { useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { PointReview } from "@/features/admin/components/PointReviewCard";
import { ActionButton } from "@/shared/ui/ActionButton";
import { noSelect } from "@/shared/ui/noSelect";
import { Body, Card, ErrorText, Field } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";
import { COMPANY_FILTERS, countCompanies, filterCompanies, formatCnpj, type Company, type CompanyFilter } from "../domain/companies";
import type { useCompanies } from "../hooks/useCompanies";
import { Chips } from "./Chips";
import { StatusBadge } from "./StatusBadge";

function CompanyCard({ c, onDecided, onDetails }: { c: Company; onDecided: () => void; onDetails: () => void }) {
  const p = usePalette();
  const [reviewing, setReviewing] = useState(false);
  const active = c.status === "liberado";
  return (
    <Card raised>
      <View style={styles.top}>
        <View style={styles.grow}>
          <Text style={[styles.name, { color: p.text }]}>{c.name}</Text>
          <Text style={[styles.cnpj, { color: p.muted }]}>{c.cnpj ? `CNPJ ${formatCnpj(c.cnpj)}` : "CNPJ não informado"}</Text>
        </View>
        <View style={styles.toggle}>
          {/* Ligar pede o checklist de aprovação; desligar pede o motivo do bloqueio (a API confere). */}
          <Switch
            testID={`toggle-${c.id}`}
            value={active}
            onValueChange={() => setReviewing(true)}
            trackColor={{ true: p.primary, false: p.border }}
            accessibilityLabel={active ? `Desativar ${c.name}` : `Ativar ${c.name}`}
          />
          <Text style={[styles.toggleText, { color: active ? p.primary : p.muted }]}>{active ? "ATIVADO" : "DESATIVADO"}</Text>
        </View>
      </View>
      <View style={styles.row}>
        <StatusBadge status={c.status} />
        <View style={styles.grow} />
        <Pressable onPress={c.status === "pending" ? () => setReviewing((r) => !r) : onDetails} style={[styles.small, noSelect, { borderColor: p.border }]}>
          <Text selectable={false} style={[styles.smallText, { color: p.text }]}>{c.status === "pending" ? "Validar" : "Ver detalhes"}</Text>
        </Pressable>
      </View>
      {reviewing ? (
        <>
          <PointReview point={c} onDecided={() => { setReviewing(false); onDecided(); }} />
          <TextLink label="Fechar" onPress={() => setReviewing(false)} />
        </>
      ) : null}
    </Card>
  );
}

/** 01. Gestão de empresas: busca, filtros, ativar/desativar e validar. */
export function CompaniesTab({ data, onDetails }: { data: ReturnType<typeof useCompanies>; onDetails: (id: string) => void }) {
  const router = useRouter();
  const p = usePalette();
  const [filter, setFilter] = useState<CompanyFilter>("todos");
  const [search, setSearch] = useState("");
  const list = data.companies ?? [];
  const counts = countCompanies(list);
  const shown = filterCompanies(list, filter, search);
  return (
    <>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Pesquisa / Auditoria</Text>
        <Pressable testID="nova-visita" accessibilityRole="button" accessibilityLabel="Registrar novo comércio" onPress={() => router.push("/coleta/nova")} style={[styles.new, noSelect, { backgroundColor: p.primary }]}>
          <Plus color={p.onPrimary} size={18} />
          <Text selectable={false} style={[styles.newText, { color: p.onPrimary }]}>Nova</Text>
        </Pressable>
      </View>
      <Field label="Buscar por CNPJ ou nome" value={search} onChangeText={setSearch} autoCorrect={false} testID="busca-empresas" />
      <Chips items={COMPANY_FILTERS.map((f) => ({ id: f.id, label: `${f.label} (${counts[f.id]})` }))} value={filter} onChange={setFilter} />
      <ErrorText>{data.error}</ErrorText>
      {data.companies === null && !data.error ? <Body muted>Carregando…</Body> : null}
      {data.companies && shown.length === 0 ? <Body muted>Nenhum estabelecimento encontrado.</Body> : null}
      {shown.map((c) => (
        <CompanyCard key={c.id} c={c} onDecided={() => void data.reload()} onDetails={() => onDetails(c.id)} />
      ))}
      <ActionButton label="Coleta em campo (comércios mapeados)" onPress={() => router.push("/coleta")} />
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
  toggle: { alignItems: "center", gap: 2 },
  toggleText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },
  row: { flexDirection: "row", alignItems: "center" },
  small: { borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  smallText: { fontSize: 14, fontWeight: "700" },
});
