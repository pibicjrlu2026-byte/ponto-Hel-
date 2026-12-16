import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ChangeDisguiseCodeButton } from "@/features/disguise/components/ChangeDisguiseCodeButton";
import { ResearcherCodeForm } from "@/features/fieldwork/components/ResearcherCodeForm";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { useTeam } from "@/features/team/hooks/useTeam";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { Body, Card, ErrorText, Screen } from "@/shared/ui/Screen";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { CLEAR_HISTORY_CONFIRM, DELETE_CONFIRM, LOGOUT_CONFIRM } from "../domain/accountMessages";
import { ACCOUNT_TITLE, accountMenu, OTHER_ACCESS, profileLabel, type MenuItem } from "../domain/menu";
import { useAccountActions } from "../hooks/useAccountActions";
import { MenuDisclosure, MenuRow, MenuSection } from "./MenuRow";

type Actions = ReturnType<typeof useAccountActions>;
type ResearcherAccess = ReturnType<typeof useResearcher>;
type Confirm = "limparHistorico" | "sair" | "excluir";

const initialsOf = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";

/** Quem está conectada: iniciais, nome e perfil. */
function ProfileHeader({ name, label }: { name: string; label: string }) {
  const p = usePalette();
  return (
    <View testID="perfil-identidade" style={styles.identity}>
      <View style={[styles.avatar, { backgroundColor: p.primarySurface }]}>
        <Text style={[styles.initials, { color: p.primary }]}>{initialsOf(name)}</Text>
      </View>
      <View style={styles.copy}>
        <Text numberOfLines={2} style={[styles.name, { color: p.text }]}>{name}</Text>
        <View style={styles.roleRow}>
          <View style={[styles.dot, { backgroundColor: p.success }]} />
          <Text style={[styles.role, { color: p.muted }]}>{label} · conta ativa</Text>
        </View>
      </View>
    </View>
  );
}

/** Uma linha do menu: abre outra tela ou faz a ação no lugar. */
function Item({ item, actions, researcher, onConfirm }: { item: MenuItem; actions: Actions; researcher: ResearcherAccess; onConfirm: (action: Confirm) => void }) {
  const router = useRouter();
  const row = { icon: item.icon, label: item.label, hint: item.hint, testID: item.testID, danger: item.danger };
  switch (item.id) {
    case "codigoDisfarce":
      return <ChangeDisguiseCodeButton renderTrigger={(open) => <MenuRow {...row} onPress={open} />} />;
    case "ativarPesquisadora":
      return <ResearcherCodeForm redeem={researcher.redeem} error={researcher.error} />;
    case "limparHistorico":
      return <MenuRow {...row} busy={actions.clearHistory.isRunning} onPress={() => onConfirm("limparHistorico")} />;
    case "sair":
      return <MenuRow {...row} busy={actions.logout.isRunning} onPress={() => onConfirm("sair")} />;
    case "excluir":
      return <MenuRow {...row} busy={actions.remove.isRunning} onPress={() => onConfirm("excluir")} />;
    case "entrar":
      return <MenuRow {...row} onPress={() => router.replace("/entrar")} />;
    default:
      return item.href ? <MenuRow {...row} onPress={() => router.push(item.href!)} /> : null;
  }
}

/**
 * Perfil (issue #184): a mesma tela para usuária, ponto de acolhimento,
 * pesquisadora e admin. O que aparece vem de accountMenu, conforme o acesso.
 * `embedded`: dentro de uma aba, sem cabeçalho de navegação por cima.
 */
export function AccountMenu({ embedded = false, name }: { embedded?: boolean; /** Nome do ponto, quando a conta tem um. */ name?: string } = {}) {
  const { user, profile, profileChecked, verified, admin } = useAuth();
  const researcher = useResearcher();
  const { team } = useTeam();
  const { mode } = useAppMode();
  const actions = useAccountActions();
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const input = { signedIn: Boolean(user), verified, role: profile?.role ?? null, admin, mode, research: researcher.status, team };
  const CONFIRM = {
    sair: { ...LOGOUT_CONFIRM, run: actions.logout, busyLabel: "Saindo…" },
    limparHistorico: { ...CLEAR_HISTORY_CONFIRM, run: actions.clearHistory, busyLabel: "Limpando…" },
    excluir: { ...DELETE_CONFIRM, run: actions.remove, busyLabel: "Excluindo…" },
  } as const;
  const pending = confirm ? CONFIRM[confirm] : null;

  return (
    <Screen title={ACCOUNT_TITLE} edges={embedded ? ["top", "left", "right"] : undefined}>
      {profile ? <ProfileHeader name={name || profile.name} label={profileLabel(input)} /> : null}
      {user && !verified ? <Body muted>{profileChecked ? "Seu perfil não foi encontrado. Confira a internet ou saia e entre de novo." : "Carregando seu perfil…"}</Body> : null}
      {actions.notice ? <Body muted>{actions.notice}</Body> : null}
      <ErrorText>{actions.error}</ErrorText>
      {accountMenu(input).map((g) => {
        const items = g.items.map((item) => <Item key={item.id} item={item} actions={actions} researcher={researcher} onConfirm={setConfirm} />);
        return g.id === "other" ? (
          <Card key={g.id} raised>
            <MenuDisclosure icon={OTHER_ACCESS.icon} label={g.title} testID={OTHER_ACCESS.testID}>
              {items}
            </MenuDisclosure>
          </Card>
        ) : (
          <MenuSection key={g.id} title={g.title}>{items}</MenuSection>
        );
      })}
      <ConfirmModal
        testID={confirm ? `confirm-${confirm}` : undefined}
        visible={pending !== null}
        tone={confirm === "sair" ? "primary" : "danger"}
        title={pending?.title ?? ""}
        message={pending?.message}
        confirmLabel={pending?.confirmLabel ?? ""}
        busy={pending?.run.isRunning}
        busyLabel={pending?.busyLabel}
        onConfirm={() => void pending?.run.trigger().finally(() => setConfirm(null))}
        onCancel={() => setConfirm(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingBottom: spacing.xs },
  avatar: { width: 56, height: 56, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 20, fontWeight: "800" },
  copy: { flex: 1, gap: 3 },
  name: { fontSize: 20, fontWeight: "700", lineHeight: 25 },
  roleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  role: { fontSize: 14 },
});
