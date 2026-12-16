import { BarChart3, ClipboardList, Database, KeyRound, List, Store, UserRound, UsersRound } from "lucide-react-native";
import { useEffect, useState } from "react";
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AccountMenu } from "@/features/account/components/AccountMenu";
import { RegistryTab } from "@/features/registry/components/RegistryTab";
import type { RegistryItem } from "@/features/registry/domain/registry";
import { UsersAdmin } from "@/features/userAdmin/components/UsersAdmin";
import { useReduceMotion } from "@/shared/hooks/useReduceMotion";
import { BottomTabs, type BottomTab } from "@/shared/ui/BottomTabs";
import { Enter, webTransition } from "@/shared/ui/motion";
import { noSelect } from "@/shared/ui/noSelect";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { canLeave } from "../domain/unsaved";
import { useCancellations } from "../hooks/useCancellations";
import { useOps } from "../hooks/useOps";
import { OpsAlert } from "./OpsCard";
import { ProtocolsTab } from "./ProtocolsTab";
import { BaseTab, type MetricsTopic } from "./BaseTab";
import { ReportTab } from "./ReportTab";
import { SuspiciousAlert } from "./SuspiciousCard";

type PrimaryNav = "pontos" | "usuarios" | "perfil";
type ContextNav = "pesquisa" | "protocolos" | "relatorios" | "base" | "lista" | "permissoes";

const POINT_CONTEXT_TABS: BottomTab<ContextNav>[] = [
  { id: "pesquisa", label: "Lista", icon: Store },
  { id: "protocolos", label: "Protocolos", icon: ClipboardList },
  { id: "relatorios", label: "Relatórios", icon: BarChart3 },
  { id: "base", label: "Métricas", icon: Database },
];
const RESEARCHER_CONTEXT_TABS = POINT_CONTEXT_TABS.filter((t) => t.id === "pesquisa" || t.id === "protocolos");
const USER_CONTEXT_TABS: BottomTab<ContextNav>[] = [
  { id: "lista", label: "Lista", icon: List },
  { id: "permissoes", label: "Acessos", icon: KeyRound },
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

/** Menu do alto: só ícones; o nome aparece apenas no item aberto. */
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
            style={({ pressed }) => [styles.contextTab, webTransition("flex-grow, background-color, transform"), noSelect, selected && [styles.contextTabOpen, { backgroundColor: p.selected }], pressed && !reduceMotion && styles.contextTabPressed]}
          >
            <Icon color={selected ? p.onSelected : p.muted} size={22} strokeWidth={selected ? 2.5 : 2} />
            {selected ? (
              <Enter from="none">
                <Text numberOfLines={1} selectable={false} style={[styles.contextLabel, { color: p.onSelected }]}>{label}</Text>
              </Enter>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Painel de pesquisa e auditoria (pesquisadoras e admins). Como início da
 * equipe (`home`), respeita o topo da tela.
 */
export function ResearchPanel({ home = false, admin = false }: { home?: boolean; admin?: boolean } = {}) {
  const p = usePalette();
  const [primary, setPrimary] = useState<PrimaryNav>("pontos");
  const [context, setContext] = useState<ContextNav>("pesquisa");
  const [selected, setSelected] = useState<RegistryItem | null>(null);
  const [topic, setTopic] = useState<MetricsTopic>("alertas");
  const ops = useOps(admin);
  const suspicious = useCancellations(admin);
  const tabs = admin ? ADMIN_PRIMARY_TABS : RESEARCHER_PRIMARY_TABS;
  const options = !admin ? RESEARCHER_CONTEXT_TABS : primary === "usuarios" ? USER_CONTEXT_TABS : POINT_CONTEXT_TABS;
  const go = async (nextPrimary: PrimaryNav, nextContext: ContextNav) => {
    if (!(await canLeave())) return;
    setPrimary(nextPrimary);
    setContext(nextContext);
    setSelected(null);
  };
  const openMetrics = (next: MetricsTopic) => {
    setTopic(next);
    void go("pontos", "base");
  };
  // Com o assunto aberto, a falha já está à vista, inclusive a que chegar agora.
  const { unseen, markViewed } = ops;
  const seeing = (t: MetricsTopic) => primary === "pontos" && context === "base" && topic === t;
  const watching = seeing("sistema");
  useEffect(() => {
    if (watching && unseen > 0) markViewed();
  }, [watching, unseen, markViewed]);
  const changePrimary = (next: PrimaryNav) => void go(next, next === "usuarios" ? "lista" : "pesquisa");
  const body = () => {
    if (primary === "usuarios") return <UsersAdmin view={context === "permissoes" ? "permissions" : "list"} />;
    if (context === "protocolos") return <ProtocolsTab />;
    if (!admin || context === "pesquisa") return <RegistryTab admin={admin} onReport={(item) => { setSelected(item); setContext("relatorios"); }} />;
    if (context === "relatorios") return <ReportTab selected={selected} onBack={() => void go("pontos", "pesquisa")} />;
    return <BaseTab topic={topic} onTopic={setTopic} ops={ops} suspicious={suspicious} />;
  };
  return (
    <View testID="painel-pesquisa" style={[styles.flex, { backgroundColor: p.background }]}>
      {primary === "perfil" ? (
        <Enter style={styles.flex}><AccountMenu embedded /></Enter>
      ) : (
        <SafeAreaView edges={home ? ["top", "left", "right"] : ["left", "right"]} style={styles.flex}>
          {/* A chave volta a rolagem para o topo ao trocar de aba. */}
          <ScrollView key={`${primary}-${context}`} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {admin && !seeing("alertas") ? <SuspiciousAlert items={suspicious.items} onOpen={() => openMetrics("alertas")} /> : null}
            {admin && primary === "pontos" && !watching ? <OpsAlert failures={ops.unseen} onOpen={() => openMetrics("sistema")} onDismiss={ops.markViewed} /> : null}
            {options.length ? <ContextTabs value={context} options={options} onChange={(next) => void go(primary, next)} /> : null}
            <Enter style={styles.body}>{body()}</Enter>
          </ScrollView>
        </SafeAreaView>
      )}
      <BottomTabs tabs={tabs} value={primary} onChange={changePrimary} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  contextTabs: { flexDirection: "row", padding: 3, borderWidth: 1, borderRadius: radius.md, gap: 4 },
  contextTab: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs, overflow: "hidden", borderRadius: radius.md },
  contextTabOpen: { flexGrow: 2.4 },
  contextLabel: { fontSize: 14, fontWeight: "800" },
  body: { gap: spacing.md },
  contextTabPressed: { opacity: 0.86, transform: [{ scale: 0.98 }] },
});
