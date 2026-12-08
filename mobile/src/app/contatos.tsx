import * as Crypto from "expo-crypto";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/ui/components/ActionButton";
import { Body, ErrorText, Field, Screen } from "@/ui/components/Screen";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { acceptInvite, createInvite, listContacts, removeContact, type Contact } from "@/data/contacts";
import { usePalette } from "@/ui/theme";
import { useAuth } from "@/ui/providers/AuthProvider";

export default function ContatosScreen() {
  const palette = usePalette();
  const { user, profile } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [code, setCode] = useState<string | null>(null);
  const [inviteInput, setInviteInput] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (user) setContacts(await listContacts(user.uid).catch(() => []));
  }, [user]);
  useEffect(() => void refresh(), [refresh]);

  const invite = useGuardedAction(async () => {
    if (!user || !profile) return;
    setError(null);
    try {
      setCode(await createInvite(user.uid, profile.name, Crypto.getRandomBytes(8)));
    } catch {
      setError("Não foi possível criar o convite.");
    }
  });

  const accept = useGuardedAction(async () => {
    if (!user || !profile) return;
    setError(null);
    try {
      const from = await acceptInvite(inviteInput, user.uid, profile.name);
      setMsg(`Pronto: você vai receber os alertas de ${from}.`);
      setInviteInput("");
    } catch (e) {
      setError(e instanceof Error && e.message.length < 80 ? e.message : "Código inválido ou vencido.");
    }
  });

  if (!user || !profile) return <Screen title="Contatos de confiança"><Body>Entre na sua conta.</Body></Screen>;

  return (
    <Screen title="Contatos de confiança">
      <Body>Quem aceitar seu convite recebe seus alertas com a sua localização. O código vale por 48 horas.</Body>
      <ActionButton label="Gerar código de convite" busy={invite.isRunning} busyLabel="Gerando…" background={palette.primary} color={palette.onPrimary} onPress={() => void invite.trigger()} />
      {code ? (
        <View style={[styles.code, { borderColor: palette.border }]}>
          <Text selectable style={[styles.codeText, { color: palette.text }]} accessibilityLabel={`Código ${code.split("").join(" ")}`}>{code}</Text>
          <Body muted>Envie esse código só para a pessoa de confiança.</Body>
        </View>
      ) : null}

      <Body>Seus contatos</Body>
      {contacts.length === 0 ? <Body muted>Nenhum contato ainda.</Body> : null}
      {contacts.map((c) => (
        <View key={c.uid} style={styles.row}>
          <Text style={[styles.name, { color: palette.text }]}>{c.name}</Text>
          <ActionButton label="Remover" background={palette.surface} color={palette.emergency} onPress={() => void removeContact(user.uid, c.uid).then(refresh)} />
        </View>
      ))}

      <Body>Recebeu um código de alguém?</Body>
      <Field label="Código do convite" value={inviteInput} onChangeText={setInviteInput} autoCapitalize="characters" maxLength={8} />
      <ActionButton label="Aceitar convite" busy={accept.isRunning} busyLabel="Conferindo…" background={palette.surface} color={palette.text} onPress={() => void accept.trigger()} />
      <ErrorText>{error}</ErrorText>
      {msg ? <Body muted>{msg}</Body> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 6, alignItems: "center" },
  codeText: { fontSize: 32, fontWeight: "700", letterSpacing: 4 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  name: { fontSize: 17, flex: 1 },
});
