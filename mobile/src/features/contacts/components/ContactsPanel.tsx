import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { spacing, usePalette } from "@/shared/ui/theme";
import { INVITE_CODE_LENGTH, INVITE_TTL_HOURS, type Contact } from "../domain/invite";
import { useContacts } from "../hooks/useContacts";
import { InviteCodeCard } from "./InviteCodeCard";

function ContactRow({ contact, onRemove }: { contact: Contact; onRemove: () => void }) {
  const palette = usePalette();
  return (
    <View style={styles.row}>
      <Text style={[styles.name, { color: palette.text }]}>{contact.name}</Text>
      <ActionButton label="Remover" variant="danger" accessibilityHint={`Remove ${contact.name} dos contatos`} onPress={onRemove} />
    </View>
  );
}

export function ContactsPanel() {
  const c = useContacts();
  if (!c.ready) return <Body>Entre na sua conta.</Body>;

  return (
    <>
      <Body>Quem aceitar o convite recebe seus alertas. Vale {INVITE_TTL_HOURS} h.</Body>
      <ActionButton testID="contacts-invite" label="Gerar código de convite" busy={c.createInvite.isRunning} busyLabel="Gerando…" variant="primary" onPress={() => void c.createInvite.trigger()} />
      {c.invite ? <InviteCodeCard invite={c.invite} hint="Envie só para quem você confia." /> : null}

      <SectionTitle>Seus contatos</SectionTitle>
      {c.contacts.length === 0 ? <Body muted>Nenhum contato ainda.</Body> : null}
      {c.contacts.map((contact) => (
        <ContactRow key={contact.uid} contact={contact} onRemove={() => void c.remove(contact.uid)} />
      ))}

      <SectionTitle>Recebeu um código de alguém?</SectionTitle>
      <Field label="Código do convite" value={c.codeInput} onChangeText={c.setCodeInput} autoCapitalize="characters" maxLength={INVITE_CODE_LENGTH} />
      <ActionButton label="Aceitar convite" busy={c.accept.isRunning} busyLabel="Conferindo…" onPress={() => void c.accept.trigger()} />
      <ErrorText>{c.error}</ErrorText>
      {c.message ? <Body muted>{c.message}</Body> : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  name: { fontSize: 17, flex: 1 },
});
