import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ChangeDisguiseCodeButton } from "@/features/disguise/components/ChangeDisguiseCodeButton";
import { useResearchMenuLinks } from "@/features/fieldwork/hooks/useResearchMenuLinks";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { canResetMode } from "@/features/onboarding/domain/appMode";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Screen, SectionTitle } from "@/shared/ui/Screen";
import { useAccountActions } from "../hooks/useAccountActions";

type Link = { label: string; href: Href; testID: string };

function useMenuLinks(): Link[] {
  const { profile, admin } = useAuth();
  const research = useResearchMenuLinks();
  return [
    { label: "Alertas recebidos", href: "/alertas", testID: "menu-alertas" },
    ...(profile?.role === "user" ? [{ label: "Contatos de confiança", href: "/contatos" as const, testID: "menu-contatos" }] : []),
    ...(profile?.role === "user" ? [{ label: "Equipe de um ponto", href: "/equipe" as const, testID: "menu-equipe" }] : []),
    ...(profile?.role === "company" ? [{ label: "Meu estabelecimento", href: "/estabelecimento" as const, testID: "menu-estabelecimento" }] : []),
    ...(admin ? [{ label: "Aprovar estabelecimentos", href: "/admin" as const, testID: "menu-admin" }] : []),
    ...research,
  ];
}

function SignedOutMenu() {
  const router = useRouter();
  const { mode, resetMode } = useAppMode();
  return (
    <Screen title="Minha conta">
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
  const { logout, remove, error } = useAccountActions();
  const [notice, setNotice] = useState<string | null>(null);
  const { mode } = useAppMode();

  if (!user) return <SignedOutMenu />;

  return (
    <Screen title={profile?.name ?? "Minha conta"}>
      {verified ? (
        links.map((l) => <ActionButton key={l.label} testID={l.testID} label={l.label} onPress={() => router.push(l.href)} />)
      ) : (
        <Body muted>Seu perfil não foi encontrado. Saia e entre de novo.</Body>
      )}

      <SectionTitle>Privacidade</SectionTitle>
      {notice ? <Body muted>{notice}</Body> : null}
      {mode === "user" ? <ChangeDisguiseCodeButton onChanged={() => setNotice("Código do disfarce alterado.")} /> : null}
      <ActionButton label="Sobre e transparência" onPress={() => router.push("/sobre")} />

      <SectionTitle>Sessão</SectionTitle>
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="logout" label="Sair" busy={logout.isRunning} busyLabel="Saindo…" onPress={() => void logout.trigger()} />
      <ActionButton label="Excluir minha conta" busy={remove.isRunning} busyLabel="Excluindo…" variant="danger" onPress={() => void remove.trigger()} />
    </Screen>
  );
}
