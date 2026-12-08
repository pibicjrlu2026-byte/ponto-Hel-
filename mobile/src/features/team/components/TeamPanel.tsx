import { StyleSheet, Text, View } from "react-native";
import { INVITE_TTL_HOURS } from "@/features/contacts/domain/invite";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { spacing, usePalette } from "@/shared/ui/theme";
import type { StaffMember } from "../domain/team";
import { useTeam } from "../hooks/useTeam";
import { InviteCodeCard } from "./InviteCodeCard";

function StaffRow({ member, onRemove }: { member: StaffMember; onRemove: () => void }) {
  const palette = usePalette();
  return (
    <View style={styles.row}>
      <Text style={[styles.name, { color: palette.text }]}>{member.name}</Text>
      <ActionButton label="Remover" variant="danger" accessibilityHint={`Remove ${member.name} da equipe`} onPress={onRemove} />
    </View>
  );
}

/** Equipe do ponto em "Meu estabelecimento" (issue #111). */
export function TeamPanel({ pointName }: { pointName: string }) {
  const t = useTeam(pointName);
  return (
    <>
      <SectionTitle>Equipe</SectionTitle>
      <Body>Quem entrar na equipe recebe os alertas do ponto no próprio celular e faz a própria formação. O código vale {INVITE_TTL_HOURS} h.</Body>
      <ActionButton
        testID="team-invite"
        label="Convidar alguém da equipe"
        busy={t.invite.isRunning}
        busyLabel="Gerando…"
        onPress={() => void t.invite.trigger()}
      />
      {t.inviteCode ? <InviteCodeCard code={t.inviteCode} hint="A pessoa entra em Minha conta > Equipe de um ponto." /> : null}
      {t.staff.length === 0 ? <Body muted>Ninguém na equipe ainda.</Body> : null}
      {t.staff.map((m) => (
        <StaffRow key={m.uid} member={m} onRemove={() => void t.remove(m)} />
      ))}
      <ErrorText>{t.error}</ErrorText>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  name: { fontSize: 17, flex: 1 },
});
