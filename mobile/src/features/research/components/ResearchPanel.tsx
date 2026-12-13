import { BarChart3, ClipboardList, Database, Store, UserRound, UsersRound } from "lucide-react-native";
import { AccountMenu } from "@/features/account/components/AccountMenu";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BottomTabs } from "@/shared/ui/BottomTabs";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { ActionButton } from "@/shared/ui/ActionButton";
import { spacing, usePalette } from "@/shared/ui/theme";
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

type Tab = "empresas" | "protocolos" | "relatorios" | "base" | "usuarios" | "conta";
const COMPANY_TAB = { id: "empresas" as const, label: "Empresas", icon: Store };
const ADMIN_TABS = [
  { id: "protocolos" as const, label: "Protocolos", icon: ClipboardList },
  { id: "relatorios" as const, label: "Relatórios", icon: BarChart3 },
  { id: "base" as const, label: "Base", icon: Database },
  { id: "usuarios" as const, label: "Usuárias", icon: UsersRound },
];

const ACCOUNT_TAB = { id: "conta" as const, label: "Conta", icon: UserRound };

function AdminMetrics({ companies }: { companies: ReturnType<typeof useCompanies> }) {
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
  const count = companies.companies?.length;
  const validated = companies.companies?.filter((company) => company.status === "liberado").length;
  return (
    <Card raised>
      <SectionTitle>Métricas da plataforma</SectionTitle>
      <ErrorText onDismiss={companies.dismissError}>{companies.error}</ErrorText>
      <Body>{`Estabelecimentos cadastrados: ${count ?? "carregando…"}`}</Body>
      <Body>{`Estabelecimentos validados: ${validated ?? "carregando…"}`}</Body>
      {protocols === null && !error ? <Body muted>Carregando protocolos…</Body> : null}
      <ErrorText onDismiss={() => setError(null)}>{error}</ErrorText>
      {error ? <ActionButton label="Tentar carregar protocolos novamente" onPress={() => void load()} /> : null}
      {protocols ? <Body>{`Protocolos cadastrados: ${protocols.length}`}</Body> : null}
      {protocols?.map((protocol) => (
        <Body key={protocol.id} muted>{`${protocol.name}: ${protocol.questions} ${protocol.questions === 1 ? "pergunta" : "perguntas"}`}</Body>
      ))}
    </Card>
  );
}

/**
 * Painel de pesquisa e auditoria (pesquisadoras e admins). Como início da
 * equipe (`home`), ganha a aba Conta e respeita o topo da tela.
 */
export function ResearchPanel({ home = false, admin = false }: { home?: boolean; admin?: boolean } = {}) {
  const p = usePalette();
  const [tab, setTab] = useState<Tab>("empresas");
  const [selected, setSelected] = useState<string | null>(null);
  const companies = useCompanies();
  const ops = useOps();
  const errors = ops.report?.errors24h ?? 0;
  const tabs = [
    COMPANY_TAB,
    ...(admin ? ADMIN_TABS.map((t) => t.id === "base" ? { ...t, badge: errors } : t) : []),
    ...(home ? [ACCOUNT_TAB] : []),
  ];
  useEffect(() => {
    if (!admin && tab !== "empresas" && tab !== "conta") setTab("empresas");
  }, [admin, tab]);
  if (tab === "conta") {
    return (
      <View testID="painel-pesquisa" style={[styles.flex, { backgroundColor: p.background }]}>
        <View style={styles.flex}>
          <AccountMenu />
        </View>
        <BottomTabs tabs={tabs} value={tab} onChange={setTab} />
      </View>
    );
  }
  return (
    <View testID="painel-pesquisa" style={[styles.flex, { backgroundColor: p.background }]}>
      <SafeAreaView edges={home ? ["top", "left", "right"] : ["left", "right"]} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {admin && tab !== "base" ? <OpsAlert report={ops.report} onOpen={() => setTab("base")} /> : null}
          {tab === "empresas" ? (
            <CompaniesTab data={companies} isAdmin={admin} onDetails={(id) => { setSelected(id); setTab("relatorios"); }} />
          ) : tab === "protocolos" ? (
            admin ? <ProtocolsTab /> : null
          ) : tab === "relatorios" ? (
            admin ? <ReportTab companies={companies.companies} selected={selected} onSelect={setSelected} onDecided={() => void companies.reload()} /> : null
          ) : tab === "usuarios" ? (
            admin ? <><AdminMetrics companies={companies} /><UsersAdmin /></> : null
          ) : (
            admin ? <BaseTab companies={companies.companies} ops={ops} /> : null
          )}
        </ScrollView>
      </SafeAreaView>
      <BottomTabs tabs={tabs} value={tab} onChange={setTab} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.lg * 2 },
});
