import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { ActionButton } from "@/ui/components/ActionButton";
import { Body, ErrorText, Screen } from "@/ui/components/Screen";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { authErrorMessage, deleteAccount, signOutEverywhere } from "@/data/account";
import { unregisterPush } from "@/services/push";
import { stopTracking } from "@/services/tracking";
import { DisguiseSetup } from "@/ui/components/DisguiseSetup";
import { usePalette } from "@/ui/theme";
import { useAuth } from "@/ui/providers/AuthProvider";

export default function ContaScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user, profile, admin, verified } = useAuth();
  const [changingCode, setChangingCode] = useState(false);
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const logout = useGuardedAction(async () => {
    await stopTracking();
    await unregisterPush();
    await signOutEverywhere();
    router.replace("/");
  });

  const remove = useGuardedAction(async () => {
    const ok = await new Promise<boolean>((resolve) =>
      Alert.alert("Excluir conta?", "Seus dados e contatos serão apagados. Isso não pode ser desfeito.", [
        { text: "Cancelar", style: "cancel", onPress: () => resolve(false) },
        { text: "Excluir", style: "destructive", onPress: () => resolve(true) },
      ]),
    );
    if (!ok) return;
    try {
      await deleteAccount();
      router.replace("/");
    } catch (e) {
      setError(authErrorMessage(e));
    }
  });

  if (changingCode) {
    return (
      <DisguiseSetup
        changing
        onCancel={() => setChangingCode(false)}
        onDone={() => {
          setChangingCode(false);
          setPinMsg("Código do disfarce alterado.");
        }}
      />
    );
  }

  if (!user) {
    return (
      <Screen title="Minha conta">
        <ActionButton label="Entrar" background={palette.primary} color={palette.onPrimary} onPress={() => router.replace("/entrar")} />
        <ActionButton label="Sobre e transparência" background={palette.surface} color={palette.text} onPress={() => router.push("/sobre")} />
      </Screen>
    );
  }

  return (
    <Screen title={profile?.name ?? "Minha conta"}>
      {!verified && <Body muted>Seu perfil não foi encontrado. Saia e entre de novo.</Body>}
      {verified && (
        <>
          <ActionButton label="Alertas recebidos" background={palette.surface} color={palette.text} onPress={() => router.push("/alertas")} />
          {profile?.role === "user" && <ActionButton label="Contatos de confiança" background={palette.surface} color={palette.text} onPress={() => router.push("/contatos")} />}
          {profile?.role === "company" && <ActionButton label="Meu estabelecimento" background={palette.surface} color={palette.text} onPress={() => router.push("/estabelecimento")} />}
          {admin && <ActionButton label="Aprovar estabelecimentos" background={palette.surface} color={palette.text} onPress={() => router.push("/admin")} />}
        </>
      )}

      {pinMsg ? <Body muted>{pinMsg}</Body> : null}
      <ActionButton label="Trocar código do disfarce" background={palette.surface} color={palette.text} onPress={() => setChangingCode(true)} />

      <ActionButton label="Sobre e transparência" background={palette.surface} color={palette.text} onPress={() => router.push("/sobre")} />

      <ErrorText>{error}</ErrorText>
      <ActionButton label="Sair" busy={logout.isRunning} busyLabel="Saindo…" background={palette.surface} color={palette.text} onPress={() => void logout.trigger()} />
      <ActionButton label="Excluir minha conta" busy={remove.isRunning} busyLabel="Excluindo…" background={palette.surface} color={palette.emergency} onPress={() => void remove.trigger()} />
    </Screen>
  );
}
