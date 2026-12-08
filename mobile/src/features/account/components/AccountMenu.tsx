import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ChangeDisguiseCodeButton } from "@/features/disguise/components/ChangeDisguiseCodeButton";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Screen, SectionTitle } from "@/shared/ui/Screen";
import { useAccountActions } from "../hooks/useAccountActions";

type Link = { label: string; href: Href };

function useMenuLinks(): Link[] {
  const { profile, admin } = useAuth();
  return [
    { label: "Alertas recebidos", href: "/alertas" },
    ...(profile?.role === "user" ? [{ label: "Contatos de confiança", href: "/contatos" as const }] : []),
    ...(profile?.role === "company" ? [{ label: "Meu estabelecimento", href: "/estabelecimento" as const }] : []),
    ...(admin ? [{ label: "Aprovar estabelecimentos", href: "/admin" as const }] : []),
  ];
}

function SignedOutMenu() {
  const router = useRouter();
  return (
    <Screen title="Minha conta">
      <ActionButton label="Entrar" variant="primary" onPress={() => router.replace("/entrar")} />
      <ActionButton label="Sobre e transparência" onPress={() => router.push("/sobre")} />
    </Screen>
  );
}

export function AccountMenu() {
  const router = useRouter();
  const { user, profile, verified } = useAuth();
  const links = useMenuLinks();
  const { logout, remove, error } = useAccountActions();
  const [notice, setNotice] = useState<string | null>(null);

  if (!user) return <SignedOutMenu />;

  return (
    <Screen title={profile?.name ?? "Minha conta"}>
      {verified ? (
        links.map((l) => <ActionButton key={l.label} label={l.label} onPress={() => router.push(l.href)} />)
      ) : (
        <Body muted>Seu perfil não foi encontrado. Saia e entre de novo.</Body>
      )}

      <SectionTitle>Privacidade</SectionTitle>
      {notice ? <Body muted>{notice}</Body> : null}
      <ChangeDisguiseCodeButton onChanged={() => setNotice("Código do disfarce alterado.")} />
      <ActionButton label="Sobre e transparência" onPress={() => router.push("/sobre")} />

      <SectionTitle>Sessão</SectionTitle>
      <ErrorText>{error}</ErrorText>
      <ActionButton label="Sair" busy={logout.isRunning} busyLabel="Saindo…" onPress={() => void logout.trigger()} />
      <ActionButton label="Excluir minha conta" busy={remove.isRunning} busyLabel="Excluindo…" variant="danger" onPress={() => void remove.trigger()} />
    </Screen>
  );
}
