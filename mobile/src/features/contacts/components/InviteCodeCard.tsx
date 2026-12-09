import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Share, StyleSheet, Text, View } from "react-native";
import { announce } from "@/shared/a11y/announce";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card } from "@/shared/ui/Screen";
import { spacing, usePalette } from "@/shared/ui/theme";
import { formatInviteExpiry, inviteShareMessage, type CreatedInvite } from "../domain/invite";

type Props = { invite: CreatedInvite; hint: string; testID?: string };

/**
 * Código de convite grande, com Copiar e Compartilhar (issue #161). O leitor de
 * tela soletra o código; o texto compartilhado é neutro.
 */
export function InviteCodeCard({ invite, hint, testID }: Props) {
  const palette = usePalette();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await Clipboard.setStringAsync(invite.code);
    setCopied(true);
    announce("Código copiado.");
  };
  const share = () => void Share.share({ message: inviteShareMessage(invite) }).catch(() => undefined);

  return (
    <Card>
      <Text
        testID={testID}
        selectable
        style={[styles.code, { color: palette.text }]}
        accessibilityLabel={`Código ${invite.code.split("").join(" ")}`}
      >
        {invite.code}
      </Text>
      <Body muted>Vale até {formatInviteExpiry(invite.expiresAt)}.</Body>
      <View style={styles.actions}>
        <View style={styles.flex}>
          <ActionButton testID="invite-copy" label={copied ? "Copiado" : "Copiar"} onPress={() => void copy().catch(() => undefined)} />
        </View>
        <View style={styles.flex}>
          <ActionButton testID="invite-share" label="Compartilhar" variant="primary" onPress={share} />
        </View>
      </View>
      <Body muted>{hint}</Body>
    </Card>
  );
}

const styles = StyleSheet.create({
  code: { fontSize: 32, fontWeight: "700", letterSpacing: 4, textAlign: "center" },
  actions: { flexDirection: "row", gap: spacing.sm },
  flex: { flex: 1 },
});
