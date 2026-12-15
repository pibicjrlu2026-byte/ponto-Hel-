import { BarChart3, CheckCircle2, ClipboardList, Database, KeyRound, List, Store, UserRound, UsersRound } from "lucide-react-native";
import { AccountMenu } from "@/features/account/components/AccountMenu";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BottomTabs, type BottomTab } from "@/shared/ui/BottomTabs";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { ActionButton } from "@/shared/ui/ActionButton";
import { noSelect } from "@/shared/ui/noSelect";
import { useReduceMotion } from "@/shared/hooks/useReduceMotion";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { researchRepository } from "../data/researchRepository";
import type { LibrarySummary } from "../domain/protocolDraft";
import { useCompanies } from "../hooks/useCompanies";
import { useOps } from "../hooks/useOps";
import { OpsAlert } from "./OpsCard";
import { BaseTab } from "./BaseTab";
import { CompaniesTab } from "./CompaniesTab";
import { ProtocolsTab } from "./ProtocolsTab";
import { ReportTab } from "./ReportTab";
import { UsersAdmin } from "@/features/userAdmin/components/UsersAdmin";

type PrimaryNav = "pontos" | "usuarios" | "perfil";
type ContextNav = "pesquisa" | "protocolos" | "relatorios" | "base" | "lista" | "permissoes";

const POINT_CONTEXT_TABS: BottomTab<ContextNav>[] = [
  { id: "pesquisa", label: "Auditoria", icon: Store },
  { id: "protocolos", label: "Protocolos", icon: ClipboardList },
  { id: "relatorios", label: "Relatórios", icon: BarChart3 },
  { id: "base", label: "Base", icon: Database },
];
const USER_CONTEXT_TABS: BottomTab<ContextNav>[] = [
  { id: "lista", label: "Lista", icon: List },
  { id: "permissoes", label: "Permissões", icon: KeyRound },
];
const ADMIN_PRIMARY_TABS: BottomTab<PrimaryNav>[] = [
  { id: "pontos", label: "Pontos", icon: Store },
  { id: "usuarios", label: "Usuárias", icon: UsersRound },
  { id: "perfil", label: "Perfil", icon: UserRound },
];
const RESEARCHER_PRIMARY_TABS: BottomTab<PrimaryNav>[] = [
  { id: "pontos", label: "Pontos", icon: Store },
  { id: "perfil", label: "Perfil", icon: UserRound },
];

function ContextTabs({ value, options, onChange }: { value: ContextNav; options: BottomTab<ContextNav>[]; onChange: (value: ContextNav) => void }) {
  const p = usePalette();
  const reduceMotion = useReduceMotion();
  return (
    <View accessibilityRole="tablist" style={[styles.contextTabs, { backgroundColor: p.surface, borderColor: p.border }]}>
      {options.map(({ id, label, icon: Icon }) => {
        const selected = id === value;
        return (
          <Pressable
            key={id}
            testID={`nav-${id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            onPress={() => {
              if (id === value) return;
              if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              onChange(id);
            }}
            style={({ pressed }) => [styles.contextTab, selected ? styles.contextTabSelected : styles.contextTabCollapsed, noSelect, selected && { backgroundColor: p.primary }, pressed && !reduceMotion && styles.contextTabPressed]}
          >
            <Icon color={selected ? p.onPrimary : p.muted} size={selected ? 19 : 23} strokeWidth={selected ? 2.5 : 2} />
            {selected ? <Text numberOfLines={1} selectable={false} style={[styles.contextLabel, { color: selected ? p.onPrimary : p.muted, fontWeight: "800" }]}>{label}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function AdminMetrics({ companies }: { companies: ReturnType<typeof useCompanies> }) {
  const palette = usePalette();
  const [protocols, setProtocols] = useState<LibrarySummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setProtocols(await researchRepository.protocols());
      setError(null);
    } catch {
      setError("Não foi possível carregar as métricas de protocolos.");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const count = companies.counts?.all ?? companies.companies?.length;
  const validated = companies.counts?.liberado ?? companies.companies?.filter((company) => company.status === "liberado").length;
  const defaultProtocol = protocols?.find((protocol) => protocol.isDefault) ?? protocols?.[0] ?? null;
  return (
    <Card raised>
      <View style={styles.metricsHeader}>
        <View style={styles.metricsTitleRow}>
          <View style={[styles.metricsTitleIcon, { backgroundColor: palette.primarySurface }]}>
            <BarChart3 size={20} color={palette.primary} strokeWidth={2.5} />
          </View>
          <View style={styles.metricsTitleCopy}>
            <SectionTitle>Métricas da plataforma</SectionTitle>
            <Text style={[styles.metricsSubtitle, { color: palette.muted }]}>Visão geral da operação</Text>
          </View>
        </View>
        <Text style={[styles.metricsUpdated, { color: palette.muted }]}>Atualizado automaticamente</Text>
      </View>
      <ErrorText onDismiss={companies.dismissError}>{companies.error}</ErrorText>
      <View style={styles.metricsGrid}>
        <MetricTile icon={Store} value={count ?? "—"} label="Pontos cadastrados" detail="na base" tone="primary" />
        <MetricTile icon={CheckCircle2} value={validated ?? "—"} label="Pontos validados" detail="com selo ativo" tone="success" />
        <MetricTile icon={ClipboardList} value={protocols?.length ?? "—"} label="Protocolos" detail="cadastrados" tone="info" />
        <MetricTile icon={ClipboardList} value={defaultProtocol?.questions ?? "—"} label="Protocolo padrão" detail="perguntas" tone="warning" />
      </View>
      <ErrorText onDismiss={() => setError(null)}>{error}</ErrorText>
      {error ? <ActionButton label="Tentar carregar protocolos novamente" onPress={() => void load()} /> : null}
      {protocols?.length ? (
        <View style={[styles.protocolList, { borderTopColor: palette.border }]}>
          <Text style={[styles.protocolListTitle, { color: palette.text }]}>Biblioteca de protocolos</Text>
          {protocols.map((protocol) => (
            <View key={protocol.id} style={styles.protocolRow}>
              <View style={[styles.protocolDot, { backgroundColor: protocol.isDefault ? palette.primary : palette.muted }]} />
              <Text numberOfLines={1} style={[styles.protocolName, { color: palette.text }]}>{protocol.name}</Text>
              <Text style={[styles.protocolQuestions, { color: palette.muted }]}>{protocol.questions} {protocol.questions === 1 ? "pergunta" : "perguntas"}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

type MetricTone = "primary" | "success" | "info" | "warning";
type MetricTileProps = { icon: ComponentType<{ color?: string; size?: number; strokeWidth?: number }>; value: number | string; label: string; detail: string; tone: MetricTone };

function MetricTile({ icon: Icon, value, label, detail, tone }: MetricTileProps) {
  const palette = usePalette();
  const colors = {
    primary: { fill: palette.primarySurface, icon: palette.primary },
    success: { fill: palette.successSurface, icon: palette.success },
    info: { fill: palette.infoSurface, icon: palette.info },
    warning: { fill: palette.warningSurface, icon: palette.warning },
  }[tone];
  return (
    <View style={[styles.metricTile, { backgroundColor: palette.surface2, borderColor: palette.border }]}>
      <View style={[styles.metricIcon, { backgroundColor: colors.fill }]}><Icon color={colors.icon} size={19} strokeWidth={2.5} /></View>
      <Text style={[styles.metricValue, { color: palette.text }]}>{value}</Text>
      <Text style={[styles.metricLabel, { color: palette.text }]}>{label}</Text>
      <Text style={[styles.metricDetail, { color: palette.muted }]}>{detail}</Text>
    </View>
  );
}

/**
 * Painel de pesquisa e auditoria (pesquisadoras e admins). Como início da
 * equipe (`home`), ganha a aba Conta e respeita o topo da tela.
 */
export function ResearchPanel({ home = false, admin = false }: { home?: boolean; admin?: boolean } = {}) {
  const p = usePalette();
  const [primary, setPrimary] = useState<PrimaryNav>("pontos");
  const [context, setContext] = useState<ContextNav>("pesquisa");
  const [selected, setSelected] = useState<string | null>(null);
  const companies = useCompanies();
  const ops = useOps();
  const errors = ops.report?.errors24h ?? 0;
  const errorKey = ops.report
    ? ops.report.events.filter((event) => event.level === "error").map((event) => event.id ?? event.requestId ?? event.at).join("|") || `count:${errors}`
    : "";
  const [viewedOpsKey, setViewedOpsKey] = useState<string | null>(null);
  const opsAlertVisible = Boolean(errors > 0 && errorKey && viewedOpsKey !== errorKey);
  const markOpsViewed = () => {
    if (errorKey) setViewedOpsKey(errorKey);
  };
  const tabs: BottomTab<PrimaryNav>[] = admin ? ADMIN_PRIMARY_TABS : RESEARCHER_PRIMARY_TABS;
  const contextOptions = primary === "usuarios" ? USER_CONTEXT_TABS : admin ? POINT_CONTEXT_TABS : POINT_CONTEXT_TABS.slice(0, 1);
  useEffect(() => {
    if (primary === "pontos" && !POINT_CONTEXT_TABS.some((tab) => tab.id === context)) setContext("pesquisa");
    if (primary === "usuarios" && !USER_CONTEXT_TABS.some((tab) => tab.id === context)) setContext("lista");
    if (!admin && context !== "pesquisa") setContext("pesquisa");
  }, [admin, context, primary]);
  const changePrimary = (next: PrimaryNav) => {
    setPrimary(next);
    setContext(next === "usuarios" ? "lista" : "pesquisa");
    setSelected(null);
  };
  const changeContext = (next: ContextNav) => {
    setContext(next);
    if (next === "base") markOpsViewed();
    setSelected(null);
  };
  const isProfile = primary === "perfil";
  if (isProfile) {
    return (
      <View testID="painel-pesquisa" style={[styles.flex, { backgroundColor: p.background }]}>
        <SafeAreaView edges={["top", "left", "right"]} style={styles.flex}>
          <AccountMenu section="perfil" />
        </SafeAreaView>
        <BottomTabs
          tabs={tabs}
          value={primary}
          onChange={changePrimary}
        />
      </View>
    );
  }
  return (
    <View testID="painel-pesquisa" style={[styles.flex, { backgroundColor: p.background }]}>
      <SafeAreaView edges={home ? ["top", "left", "right"] : ["left", "right"]} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {primary === "pontos" && admin ? <OpsAlert report={opsAlertVisible ? ops.report : null} onOpen={() => { markOpsViewed(); changePrimary("pontos"); setContext("base"); }} /> : null}
          {contextOptions.length > 1 ? <ContextTabs value={context} options={contextOptions} onChange={changeContext} /> : null}
          {primary === "pontos" && context === "pesquisa" ? (
            <CompaniesTab data={companies} isAdmin={admin} onDetails={(id) => { setSelected(id); setContext("relatorios"); }} />
          ) : primary === "pontos" && admin && context === "protocolos" ? (
            <ProtocolsTab />
          ) : primary === "pontos" && admin && context === "relatorios" ? (
            <ReportTab companies={companies.companies} selected={selected} onSelect={setSelected} onDecided={() => void companies.reload()} />
          ) : primary === "pontos" && admin && context === "base" ? (
            <BaseTab companies={companies.companies} ops={ops} />
          ) : primary === "usuarios" && admin && context === "lista" ? (
            <>
              <UsersAdmin view="list" onNew={() => setContext("permissoes")} />
              <AdminMetrics companies={companies} />
            </>
          ) : primary === "usuarios" && admin && context === "permissoes" ? (
            <UsersAdmin view="permissions" />
          ) : null}
        </ScrollView>
      </SafeAreaView>
      <BottomTabs tabs={tabs} value={primary} onChange={changePrimary} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  contextTabs: { flexDirection: "row", padding: 3, borderWidth: 1, borderRadius: radius.md, gap: 4 },
  contextTab: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, borderRadius: radius.md, paddingHorizontal: spacing.xs },
  contextTabSelected: { flexGrow: 1, flexBasis: 0 },
  contextTabCollapsed: { width: 52 },
  contextLabel: { fontSize: 13 },
  contextTabPressed: { opacity: 0.86, transform: [{ scale: 0.98 }] },
  metricsHeader: { gap: spacing.xs },
  metricsTitleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  metricsTitleIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  metricsTitleCopy: { flex: 1, gap: 2 },
  metricsSubtitle: { fontSize: 13, fontWeight: "600" },
  metricsUpdated: { fontSize: 12, marginLeft: 48 },
  metricsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: spacing.sm },
  metricTile: { width: "48.5%", minHeight: 132, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, justifyContent: "center", gap: 2 },
  metricIcon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", marginBottom: spacing.xs },
  metricValue: { fontSize: 30, lineHeight: 34, fontWeight: "800", letterSpacing: -0.5 },
  metricLabel: { fontSize: 14, lineHeight: 18, fontWeight: "700" },
  metricDetail: { fontSize: 12, lineHeight: 16 },
  protocolList: { borderTopWidth: 1, paddingTop: spacing.md, gap: spacing.sm },
  protocolListTitle: { fontSize: 14, fontWeight: "800" },
  protocolRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  protocolDot: { width: 8, height: 8, borderRadius: 4 },
  protocolName: { flex: 1, fontSize: 14, fontWeight: "700" },
  protocolQuestions: { fontSize: 13 },
});
