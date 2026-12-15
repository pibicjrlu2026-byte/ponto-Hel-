import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ChangeDisguiseCodeButton } from "@/features/disguise/components/ChangeDisguiseCodeButton";
import { useTeam } from "@/features/team/hooks/useTeam";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { ResearcherCodeForm } from "@/features/fieldwork/components/ResearcherCodeForm";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { Body, Card, ErrorText, Screen } from "@/shared/ui/Screen";
import { spacing, usePalette } from "@/shared/ui/theme";
import { ACCOUNT_TITLE, accountMenu, OTHER_ACCESS, showBrand, type MenuGroup, type MenuItem } from "../domain/menu";
import { useAccountActions } from "../hooks/useAccountActions";
import { AccountDetails } from "./AccountDetails";
import { MenuDisclosure, MenuRow, MenuSection } from "./MenuRow";
import { RecoveryEmailSection } from "./RecoveryEmailSection";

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

/** Uma linha do menu: abre outra tela ou faz a ação no lugar. */
function Item({ item, actions, researcher, onNotice }: { item: MenuItem; actions: Actions; researcher: ResearcherAccess; onNotice: (text: string) => void }) {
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
      return <MenuRow {...row} busy={actions.clearHistory.isRunning} label={actions.clearHistory.isRunning ? "Limpando…" : item.label} onPress={() => void actions.clearHistory.trigger()} />;
    case "sair":
      return <MenuRow {...row} busy={actions.logout.isRunning} label={actions.logout.isRunning ? "Saindo…" : item.label} onPress={() => void actions.logout.trigger()} />;
    case "excluir":
      return <MenuRow {...row} busy={actions.remove.isRunning} label={actions.remove.isRunning ? "Excluindo…" : item.label} onPress={() => void actions.remove.trigger()} />;
    case "entrar":
      return <MenuRow {...row} onPress={() => router.replace("/entrar")} />;
    case "trocarModo":
      return <MenuRow {...row} onPress={() => void resetMode()} />;
    default:
      return item.href ? <MenuRow {...row} onPress={() => router.push(item.href!)} /> : null;
  }
}

/** Minha conta (issue #184): grupos com ícones, só o que vale para o tipo de conta. */
export function AccountMenu() {
  const { user, profile, verified, admin, account } = useAuth();
  const researcher = useResearcher();
  const { status: research } = researcher;
  const { team } = useTeam();
  const { mode } = useAppMode();
  const actions = useAccountActions();
  const [notice, setNotice] = useState<string | null>(null);
  const groups = accountMenu({ signedIn: Boolean(user), verified, role: profile?.role ?? null, admin, mode, research, team });

  return (
    <Screen title={ACCOUNT_TITLE}>
      {showBrand(mode) ? <Brand /> : null}
      {user && !verified ? <Body muted>Seu perfil não foi encontrado. Saia e entre de novo.</Body> : null}
      {notice ? <Body muted>{notice}</Body> : null}
      {actions.notice ? <Body muted>{actions.notice}</Body> : null}
      <ErrorText>{actions.error}</ErrorText>
      {verified && profile ? <AccountDetails profile={profile} admin={admin} research={research} account={account} /> : null}
      {groups.map((g) => {
        const items = g.items.map((item) => <Item key={item.id + item.label} item={item} actions={actions} researcher={researcher} onNotice={setNotice} />);
        return g.id === "other" ? <OtherAccess key={g.id} group={g}>{items}</OtherAccess> : (
          <MenuSection key={g.id} title={g.title}>
            {items}
          </MenuSection>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE, borderRadius: 12 },
  brandName: { fontSize: 20, fontWeight: "800" },
});
