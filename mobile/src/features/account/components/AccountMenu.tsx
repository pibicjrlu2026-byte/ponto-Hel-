import { useRouter } from "expo-router";
import { useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ChangeDisguiseCodeButton } from "@/features/disguise/components/ChangeDisguiseCodeButton";
import { DuressCodeSection } from "@/features/disguise/components/DuressCodeSection";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { canResetMode } from "@/features/onboarding/domain/appMode";
import { useMembershipState } from "@/features/team/hooks/useMembership";
import { useUsabilityInvite } from "@/features/usability/hooks/useUsabilitySurvey";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Screen, SectionTitle } from "@/shared/ui/Screen";
import { ACCOUNT_TITLE, accountMenu, type MenuLink } from "../domain/menu";
import { useAccountActions } from "../hooks/useAccountActions";
import { RecoveryEmailSection } from "./RecoveryEmailSection";

function useMenuLinks() {
  const { profile, admin } = useAuth();
  const { status } = useResearcher();
  const { state: team } = useMembershipState();
  const survey = useUsabilityInvite();
  return accountMenu({ role: profile?.role ?? null, admin, staffMember: team.status === "member", research: status, survey });
}

function MenuLinks({ links }: { links: MenuLink[] }) {
  const router = useRouter();
  return links.map((l) => <ActionButton key={l.testID} testID={l.testID} label={l.label} onPress={() => router.push(l.href)} />);
}

/** Acessos de outros papéis (equipe de um ponto, pesquisa), escondidos até ela pedir. */
function OtherAccess({ links }: { links: MenuLink[] }) {
  const [open, setOpen] = useState(false);
  if (links.length === 0) return null;
  return (
    <>
      <ActionButton
        testID="menu-outros"
        label={open ? "Ocultar outros acessos" : "Outros acessos"}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
      />
      {open ? <MenuLinks links={links} /> : null}
    </>
  );
}

function SignedOutMenu() {
  const router = useRouter();
  const { mode, resetMode } = useAppMode();
  return (
    <Screen title={ACCOUNT_TITLE}>
      <ActionButton testID="menu-entrar" label="Entrar" variant="primary" onPress={() => router.replace("/entrar")} />
      <ActionButton label="Sobre e transparência" onPress={() => router.push("/sobre")} />
      {canResetMode(mode) ? <ActionButton testID="menu-refazer-tour" label="Trocar quem usa este celular" onPress={() => void resetMode()} /> : null}
    </Screen>
  );
}

export function AccountMenu() {
  const router = useRouter();
  const { user, profile, verified } = useAuth();
  const links = useMenuLinks();
  const { logout, remove, clearHistory, error, notice: accountNotice } = useAccountActions();
  const [notice, setNotice] = useState<string | null>(null);
  const { mode } = useAppMode();

  if (!user) return <SignedOutMenu />;

  return (
    <Screen title={ACCOUNT_TITLE}>
      {verified ? (
        <>
          <MenuLinks links={links.main} />
          <OtherAccess links={links.other} />
        </>
      ) : (
        <Body muted>Seu perfil não foi encontrado. Saia e entre de novo.</Body>
      )}

      <SectionTitle>Privacidade</SectionTitle>
      {notice ? <Body muted>{notice}</Body> : null}
      {accountNotice ? <Body muted>{accountNotice}</Body> : null}
      {mode === "user" ? <ChangeDisguiseCodeButton onChanged={() => setNotice("Código do disfarce alterado.")} /> : null}
      {mode === "user" ? <DuressCodeSection onNotice={setNotice} /> : null}
      {profile?.role === "user" ? (
        <ActionButton
          testID="clear-history"
          label="Limpar meu histórico"
          busy={clearHistory.isRunning}
          busyLabel="Limpando…"
          onPress={() => void clearHistory.trigger()}
          accessibilityHint="Tira seu nome, sua localização e o trajeto dos alertas que você enviou"
        />
      ) : null}
      <ActionButton label="Sobre e transparência" onPress={() => router.push("/sobre")} />

      {verified ? (
        <>
          <SectionTitle>Acesso</SectionTitle>
          <RecoveryEmailSection />
        </>
      ) : null}

      <SectionTitle>Sessão</SectionTitle>
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="logout" label="Sair" busy={logout.isRunning} busyLabel="Saindo…" onPress={() => void logout.trigger()} />
      <ActionButton label="Excluir minha conta" busy={remove.isRunning} busyLabel="Excluindo…" variant="danger" onPress={() => void remove.trigger()} />
    </Screen>
  );
}
