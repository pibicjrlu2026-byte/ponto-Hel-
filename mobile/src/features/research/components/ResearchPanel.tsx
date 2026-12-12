import { BarChart3, ClipboardList, Database, Store } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BottomTabs } from "@/shared/ui/BottomTabs";
import { spacing, usePalette } from "@/shared/ui/theme";
import { useCompanies } from "../hooks/useCompanies";
import { useOps } from "../hooks/useOps";
import { OpsAlert } from "./OpsCard";
import { BaseTab } from "./BaseTab";
import { CompaniesTab } from "./CompaniesTab";
import { ProtocolsTab } from "./ProtocolsTab";
import { ReportTab } from "./ReportTab";

type Tab = "empresas" | "protocolos" | "relatorios" | "base";
const BASE_TABS = [
  { id: "empresas" as const, label: "Empresas", icon: Store },
  { id: "protocolos" as const, label: "Protocolos", icon: ClipboardList },
  { id: "relatorios" as const, label: "Relatórios", icon: BarChart3 },
  { id: "base" as const, label: "Base", icon: Database },
];

/** Painel de pesquisa e auditoria (pesquisadoras e admins). */
export function ResearchPanel() {
  const p = usePalette();
  const [tab, setTab] = useState<Tab>("empresas");
  const [selected, setSelected] = useState<string | null>(null);
  const companies = useCompanies();
  const ops = useOps();
  const errors = ops.report?.errors24h ?? 0;
  const tabs = BASE_TABS.map((t) => (t.id === "base" ? { ...t, badge: errors } : t));
  return (
    <View testID="painel-pesquisa" style={[styles.flex, { backgroundColor: p.background }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {tab !== "base" ? <OpsAlert report={ops.report} onOpen={() => setTab("base")} /> : null}
          {tab === "empresas" ? (
            <CompaniesTab data={companies} onDetails={(id) => { setSelected(id); setTab("relatorios"); }} />
          ) : tab === "protocolos" ? (
            <ProtocolsTab />
          ) : tab === "relatorios" ? (
            <ReportTab companies={companies.companies} selected={selected} onSelect={setSelected} onDecided={() => void companies.reload()} />
          ) : (
            <BaseTab companies={companies.companies} ops={ops} />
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
