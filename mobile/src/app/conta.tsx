import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { ActionButton } from "@/ui/components/ActionButton";
import { Body, ErrorText, Field, Screen } from "@/ui/components/Screen";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { authErrorMessage, deleteAccount, signOutEverywhere } from "@/data/account";
import { unregisterPush } from "@/services/push";
import { stopTracking } from "@/services/tracking";
import { changeDisguisePin } from "@/data/disguise";
import { usePalette } from "@/ui/theme";
import { pinProblem } from "@/domain/validation";
import { useAuth } from "@/ui/providers/AuthProvider";

export default function ContaScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user, profile, admin, verified } = useAuth();
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const changePin = useGuardedAction(async () => {
    const problem = pinProblem(newPin);
    if (problem) return setPinMsg(problem);
    const r = await changeDisguisePin(currentPin, newPin);
    setPinMsg(r.ok ? "Código alterado." : r.waitMs ? `Muitas tentativas. Aguarde ${Math.ceil(r.waitMs / 1000)} s.` : "Código atual incorreto.");
    if (r.ok) {
      setCurrentPin("");
      setNewPin("");
    }
  });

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

  if (!user) {
    return (
      <Screen title="Minha conta">
        <ActionButton label="Entrar" background={palette.primary} color={palette.onPrimary} onPress={() => router.replace("/entrar")} />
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

      <Body>Código do disfarce</Body>
      <Field label="Código atual" value={currentPin} onChangeText={setCurrentPin} keyboardType="number-pad" secureTextEntry maxLength={8} />
      <Field label="Novo código" value={newPin} onChangeText={setNewPin} keyboardType="number-pad" secureTextEntry maxLength={8} />
      {pinMsg ? <Body muted>{pinMsg}</Body> : null}
      <ActionButton label="Trocar código" busy={changePin.isRunning} busyLabel="Conferindo…" background={palette.surface} color={palette.text} onPress={() => void changePin.trigger()} />

      <ErrorText>{error}</ErrorText>
      <ActionButton label="Sair" busy={logout.isRunning} busyLabel="Saindo…" background={palette.surface} color={palette.text} onPress={() => void logout.trigger()} />
      <ActionButton label="Excluir minha conta" busy={remove.isRunning} busyLabel="Excluindo…" background={palette.surface} color={palette.emergency} onPress={() => void remove.trigger()} />
    </Screen>
  );
}
