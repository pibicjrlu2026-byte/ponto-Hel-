import { BarChart3, CheckCircle2, ClipboardList, Database, KeyRound, List, Store, UserRound, UsersRound } from "lucide-react-native";
import { AccountMenu } from "@/features/account/components/AccountMenu";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BottomTabs, type BottomTab } from "@/shared/ui/BottomTabs";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { ActionButton } from "@/shared/ui/ActionButton";
import { noSelect } from "@/shared/ui/noSelect";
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

type MainFlow = "empresas" | "usuarios";
type PanelNav = "pesquisa" | "protocolos" | "relatorios" | "base" | "lista" | "permissoes" | "perfil" | "conta";
const COMPANY_TABS: BottomTab<PanelNav>[] = [
  { id: "pesquisa", label: "Auditoria de pesquisa", icon: Store },
  { id: "protocolos", label: "Protocolos", icon: ClipboardList },
  { id: "relatorios", label: "Relatórios", icon: BarChart3 },
  { id: "base", label: "Base", icon: Database },
];
const USER_TABS: BottomTab<PanelNav>[] = [
  { id: "lista", label: "Lista", icon: List },
  { id: "permissoes", label: "Permissões", icon: KeyRound },
  { id: "perfil", label: "Perfil", icon: UserRound },
];
const PERSONAL_TABS: BottomTab<PanelNav>[] = [
  { id: "pesquisa", label: "Pontos de acolhimento", icon: Store },
  { id: "conta", label: "Conta", icon: UserRound },
];

function MainFlowTabs({ value, onChange }: { value: MainFlow; onChange: (value: MainFlow) => void }) {
  const p = usePalette();
  const options = [
    { id: "empresas" as const, label: "Pontos de acolhimento", icon: Store },
    { id: "usuarios" as const, label: "Usuárias", icon: UsersRound },
  ];
  return (
    <View accessibilityRole="tablist" style={[styles.flowTabs, { backgroundColor: p.surface, borderColor: p.border }]}>
      {options.map(({ id, label, icon: Icon }) => {
        const selected = id === value;
        return (
          <Pressable
            key={id}
            testID={`fluxo-${id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(id)}
            style={[styles.flowTab, noSelect, selected && { backgroundColor: p.primary }]}
          >
            <Icon color={selected ? p.onPrimary : p.muted} size={20} strokeWidth={selected ? 2.5 : 2} />
            <Text selectable={false} style={[styles.flowLabel, { color: selected ? p.onPrimary : p.muted, fontWeight: selected ? "800" : "600" }]}>{label}</Text>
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
  const [flow, setFlow] = useState<MainFlow>("empresas");
  const [nav, setNav] = useState<PanelNav>("pesquisa");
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
  const tabs: BottomTab<PanelNav>[] = admin ? (flow === "empresas"
    ? COMPANY_TABS.map((tab) => tab.id === "base" ? { ...tab, badge: opsAlertVisible ? errors : undefined } : tab)
    : USER_TABS) : home ? PERSONAL_TABS : [];
  useEffect(() => {
    if (admin && flow === "empresas" && !COMPANY_TABS.some((tab) => tab.id === nav)) setNav("pesquisa");
    if (admin && flow === "usuarios" && !USER_TABS.some((tab) => tab.id === nav)) setNav("lista");
    if (!admin && !home && nav !== "pesquisa") setNav("pesquisa");
    if (!admin && home && nav !== "pesquisa" && nav !== "conta") setNav("pesquisa");
  }, [admin, flow, home, nav]);
  const changeFlow = (next: MainFlow) => {
    setFlow(next);
    setNav(next === "empresas" ? "pesquisa" : "lista");
    setSelected(null);
  };
  const changeNav = (next: PanelNav) => {
    setNav(next);
    if (next === "base") markOpsViewed();
    if (next === "perfil") setFlow("usuarios");
    if (next === "pesquisa" || next === "protocolos" || next === "relatorios" || next === "base") setSelected(null);
  };
  const isProfile = admin ? flow === "usuarios" && nav === "perfil" : home && nav === "conta";
  if (isProfile) {
    return (
      <View testID="painel-pesquisa" style={[styles.flex, { backgroundColor: p.background }]}>
        <View style={styles.flex}>
          <AccountMenu section="perfil" />
        </View>
        <BottomTabs
          tabs={tabs}
          value={nav}
          onChange={changeNav}
        />
      </View>
    );
  }
  return (
    <View testID="painel-pesquisa" style={[styles.flex, { backgroundColor: p.background }]}>
      <SafeAreaView edges={home ? ["top", "left", "right"] : ["left", "right"]} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {admin ? <OpsAlert report={opsAlertVisible ? ops.report : null} onOpen={() => { markOpsViewed(); changeFlow("empresas"); setNav("base"); }} /> : null}
          {admin ? <MainFlowTabs value={flow} onChange={changeFlow} /> : null}
          {flow === "empresas" && nav === "pesquisa" ? (
            <CompaniesTab data={companies} isAdmin={admin} onDetails={(id) => { setSelected(id); setNav("relatorios"); }} />
          ) : flow === "empresas" && admin && nav === "protocolos" ? (
            <ProtocolsTab />
          ) : flow === "empresas" && admin && nav === "relatorios" ? (
            <ReportTab companies={companies.companies} selected={selected} onSelect={setSelected} onDecided={() => void companies.reload()} />
          ) : flow === "empresas" && admin && nav === "base" ? (
            <BaseTab companies={companies.companies} ops={ops} />
          ) : flow === "usuarios" && admin && nav === "lista" ? (
            <>
              <UsersAdmin view="list" onNew={() => setNav("permissoes")} />
              <AdminMetrics companies={companies} />
            </>
          ) : flow === "usuarios" && admin && nav === "permissoes" ? (
            <UsersAdmin view="permissions" />
          ) : null}
        </ScrollView>
      </SafeAreaView>
      {tabs.length ? <BottomTabs tabs={tabs} value={nav} onChange={changeNav} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  flowTabs: { flexDirection: "row", padding: 3, borderWidth: 1, borderRadius: radius.md, gap: 4 },
  flowTab: { flex: 1, minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, borderRadius: radius.md, paddingHorizontal: spacing.xs },
  flowLabel: { fontSize: 15 },
  profileFlow: { padding: spacing.md, paddingBottom: 0 },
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
