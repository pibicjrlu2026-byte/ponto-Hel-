import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { BriefcaseBusiness, CheckCircle2, Clock3, KeyRound, Shield, UserRound } from "lucide-react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ChangeDisguiseCodeButton } from "@/features/disguise/components/ChangeDisguiseCodeButton";
import { useTeam } from "@/features/team/hooks/useTeam";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { ResearcherCodeForm } from "@/features/fieldwork/components/ResearcherCodeForm";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { Body, Card, ErrorText, Screen } from "@/shared/ui/Screen";
import { spacing, usePalette } from "@/shared/ui/theme";
import { ACCOUNT_TITLE, accountMenu, ITEMS, OTHER_ACCESS, showBrand, type MenuGroup, type MenuItem } from "../domain/menu";
import { useAccountActions } from "../hooks/useAccountActions";
import { AccountDetails } from "./AccountDetails";
import { MenuDisclosure, MenuRow, MenuSection } from "./MenuRow";
import { RecoveryEmailSection } from "./RecoveryEmailSection";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { CLEAR_HISTORY_CONFIRM, DELETE_CONFIRM } from "../domain/accountMessages";

const LOGO = require("../../../../assets/icon.png") as number;
const LOGO_SIZE = 56;

/** Logo e nome do projeto, só no celular do estabelecimento (fora do disfarce). */
function Brand() {
  const p = usePalette();
  return (
    <View style={styles.brand} accessible accessibilityLabel="Ponto Helô">
      <Image source={LOGO} style={styles.logo} accessibilityIgnoresInvertColors />
      <Text style={[styles.brandName, { color: p.text }]}>Ponto Helô</Text>
    </View>
  );
}

/** Acessos de outros papéis (pesquisa), escondidos até ela abrir. */
function OtherAccess({ group, children }: { group: MenuGroup; children: ReactNode }) {
  return (
    <Card>
      <MenuDisclosure icon={OTHER_ACCESS.icon} label={group.title} testID={OTHER_ACCESS.testID}>
        {children}
      </MenuDisclosure>
    </Card>
  );
}

type Actions = ReturnType<typeof useAccountActions>;
type ResearcherAccess = ReturnType<typeof useResearcher>;
type SensitiveAction = "clearHistory" | "deleteAccount";

function ProfileIdentity({ name, admin, role, research }: { name: string; admin: boolean; role: string; research: ResearcherAccess["status"] }) {
  const p = usePalette();
  const label = admin ? "Administrador" : research === "researcher" ? "Pesquisadora" : role === "company" ? "Estabelecimento" : "Conta pessoal";
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "PH";
  return (
    <Card highlighted raised>
      <View style={styles.identity}>
      <View style={[styles.identityIcon, { backgroundColor: p.primary }]}><Text style={[styles.identityInitials, { color: p.onPrimary }]}>{initials}</Text></View>
      <View style={styles.identityCopy}>
        <Text style={[styles.identityEyebrow, { color: p.muted }]}>Conta ativa</Text>
        <Text style={[styles.identityName, { color: p.text }]}>{name}</Text>
        <View style={[styles.identityRole, { backgroundColor: p.surface2 }]}><CheckCircle2 size={14} color={p.success} /><Text style={[styles.identityRoleText, { color: p.text }]}>{label}</Text></View>
      </View>
      </View>
    </Card>
  );
}

/** Uma linha do menu: abre outra tela ou faz a ação no lugar. */
function Item({ item, actions, researcher, onNotice, onRequestConfirm }: { item: MenuItem; actions: Actions; researcher: ResearcherAccess; onNotice: (text: string) => void; onRequestConfirm: (action: SensitiveAction) => void }) {
  const router = useRouter();
  const { resetMode } = useAppMode();
  const row = { icon: item.icon, label: item.label, testID: item.testID, danger: item.danger };
  switch (item.id) {
    case "codigoDisfarce":
      return <ChangeDisguiseCodeButton renderTrigger={(open) => <MenuRow {...row} onPress={open} />} />;
    case "emailRecuperacao":
      return (
        <MenuDisclosure {...row}>
          <RecoveryEmailSection />
        </MenuDisclosure>
      );
    case "ativarPesquisadora":
      return (
        <MenuDisclosure {...row}>
          <ResearcherCodeForm redeem={researcher.redeem} error={researcher.error} />
        </MenuDisclosure>
      );
    case "limparHistorico":
      return <MenuRow {...row} busy={actions.clearHistory.isRunning} label={actions.clearHistory.isRunning ? "Limpando…" : item.label} onPress={() => onRequestConfirm("clearHistory")} />;
    case "sair":
      return <MenuRow {...row} busy={actions.logout.isRunning} label={actions.logout.isRunning ? "Saindo…" : item.label} onPress={() => void actions.logout.trigger()} />;
    case "excluir":
      return <MenuRow {...row} busy={actions.remove.isRunning} label={actions.remove.isRunning ? "Excluindo…" : item.label} onPress={() => onRequestConfirm("deleteAccount")} />;
    case "entrar":
      return <MenuRow {...row} onPress={() => router.replace("/entrar")} />;
    case "trocarModo":
      return <MenuRow {...row} onPress={() => void resetMode()} />;
    default:
      return item.href ? <MenuRow {...row} onPress={() => router.push(item.href!)} /> : null;
  }
}

/** Minha conta (issue #184): grupos com ícones, só o que vale para o tipo de conta. */
export type AccountSection = "perfil" | "empresas" | "convites" | "historico" | "seguranca";
const SECTION_LINKS = [
  { id: "perfil" as const, label: "Perfil", icon: UserRound },
  { id: "empresas" as const, label: "Pontos de acolhimento", icon: BriefcaseBusiness },
  { id: "convites" as const, label: "Convites", icon: KeyRound },
  { id: "historico" as const, label: "Histórico", icon: Clock3 },
  { id: "seguranca" as const, label: "Privacidade", icon: Shield },
];

export function AccountMenu({ section }: { section?: AccountSection } = {}) {
  const router = useRouter();
  const palette = usePalette();
  const { user, profile, verified, admin, account } = useAuth();
  const researcher = useResearcher();
  const { status: research } = researcher;
  const { team } = useTeam();
  const { mode } = useAppMode();
  const actions = useAccountActions();
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<SensitiveAction | null>(null);
  const groups = accountMenu({ signedIn: Boolean(user), verified, role: profile?.role ?? null, admin, mode, research, team });
  const sectionLinks = SECTION_LINKS.filter((item) => item.id === "perfil" || item.id === "seguranca"
    || (item.id === "empresas" && (profile?.role === "company" || admin || research === "researcher"))
    || (item.id === "convites" && (admin || (profile?.role === "user" && (research === "none" || research === "requested"))))
    || (item.id === "historico" && profile?.role === "user" && !team));
  const visibleGroups = !section ? [] : groups.map((g) => ({ ...g, items: g.items.filter((item) => {
    if (section === "perfil") return ["emailRecuperacao", "sair", "excluir", "entrar", "trocarModo"].includes(item.id);
    if (section === "empresas") return ["estabelecimento", "admin", "painel", "coleta", "indicadores", "usuarios"].includes(item.id);
    if (section === "convites") return ["ativarPesquisadora", "usuarios"].includes(item.id);
    if (section === "historico") return ["alertas", "limparHistorico"].includes(item.id);
    return ["codigoDisfarce", "sobre"].includes(item.id);
  }) })).filter((g) => g.items.length > 0);
  const profileOnly = section === "perfil" && Boolean(user && verified && profile);

  return (
    <Screen title={section ? SECTION_LINKS.find((item) => item.id === section)?.label ?? ACCOUNT_TITLE : ACCOUNT_TITLE}>
      {user && verified && !profileOnly ? <View style={styles.subnav} accessibilityRole="tablist">{sectionLinks.map(({ id, label, icon: Icon }) => <Pressable key={id} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: section === id }} onPress={() => router.push(`/conta/${id}`)} style={[styles.navItem, { backgroundColor: section === id ? palette.primary : palette.surface }]}><Icon size={19} color={section === id ? palette.onPrimary : palette.muted} /><Text style={{ color: section === id ? palette.onPrimary : palette.muted, fontSize: 12 }}>{label}</Text></Pressable>)}</View> : null}
      {showBrand(mode) && !profileOnly ? <Brand /> : null}
      {!section && user && verified ? <View style={styles.tiles}>{sectionLinks.map(({ id, label, icon: Icon }) => <Pressable key={id} accessibilityRole="button" onPress={() => router.push(`/conta/${id}`)} style={[styles.tile, { backgroundColor: palette.surface, borderColor: palette.border }]}><Icon size={24} color={palette.primary} /><Text style={{ color: palette.text, fontWeight: "700" }}>{label}</Text></Pressable>)}</View> : null}
      {user && !verified ? <Body muted>Seu perfil não foi encontrado. Saia e entre de novo.</Body> : null}
      {notice ? <Body muted>{notice}</Body> : null}
      {actions.notice ? <Body muted>{actions.notice}</Body> : null}
      <ErrorText>{actions.error}</ErrorText>
      {profileOnly && profile ? (
        <>
          <ProfileIdentity name={profile.name} admin={admin} role={profile.role} research={research} />
          <AccountDetails profile={profile} admin={admin} research={research} account={account} />
          <MenuSection title="Conta">
            <Item item={ITEMS.emailRecuperacao} actions={actions} researcher={researcher} onNotice={setNotice} onRequestConfirm={setConfirmAction} />
            <Item item={ITEMS.sair} actions={actions} researcher={researcher} onNotice={setNotice} onRequestConfirm={setConfirmAction} />
          </MenuSection>
          <MenuSection title="Zona de risco">
            <Item item={ITEMS.excluir} actions={actions} researcher={researcher} onNotice={setNotice} onRequestConfirm={setConfirmAction} />
          </MenuSection>
        </>
      ) : null}
      {(section && !profileOnly ? visibleGroups : !section && (!user || !verified) ? groups : []).map((g) => {
        const items = g.items.map((item) => <Item key={item.id + item.label} item={item} actions={actions} researcher={researcher} onNotice={setNotice} onRequestConfirm={setConfirmAction} />);
        return g.id === "other" ? <OtherAccess key={g.id} group={g}>{items}</OtherAccess> : (
          <MenuSection key={g.id} title={g.title}>
            {items}
          </MenuSection>
        );
      })}
      <ConfirmModal
        testID={confirmAction ? `confirm-${confirmAction}` : undefined}
        visible={confirmAction !== null}
        tone="danger"
        title={confirmAction === "deleteAccount" ? DELETE_CONFIRM.title : CLEAR_HISTORY_CONFIRM.title}
        message={confirmAction === "deleteAccount" ? DELETE_CONFIRM.message : CLEAR_HISTORY_CONFIRM.message}
        confirmLabel={confirmAction === "deleteAccount" ? DELETE_CONFIRM.confirmLabel : CLEAR_HISTORY_CONFIRM.confirmLabel}
        busy={confirmAction === "deleteAccount" ? actions.remove.isRunning : actions.clearHistory.isRunning}
        busyLabel={confirmAction === "deleteAccount" ? "Excluindo…" : "Limpando…"}
        onConfirm={() => {
          const action = confirmAction;
          if (!action) return;
          void (action === "deleteAccount" ? actions.remove.trigger() : actions.clearHistory.trigger()).finally(() => setConfirmAction(null));
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE, borderRadius: 12 },
  brandName: { fontSize: 20, fontWeight: "800" },
  subnav: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 4 },
  navItem: { flexGrow: 1, alignItems: "center", gap: 3, paddingVertical: 8, paddingHorizontal: 9, borderRadius: 12 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: { minWidth: "47%", flexGrow: 1, minHeight: 92, borderWidth: 1, borderRadius: 18, padding: spacing.md, justifyContent: "space-between" },
  identity: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  identityIcon: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  identityInitials: { fontSize: 20, fontWeight: "900", letterSpacing: 0.5 },
  identityCopy: { flex: 1, gap: 3 },
  identityEyebrow: { fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1 },
  identityName: { fontSize: 22, fontWeight: "800" },
  identityRole: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  identityRoleText: { fontSize: 13, fontWeight: "700" },
});
