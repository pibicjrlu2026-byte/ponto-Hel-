import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { API_URL } from "@/shared/config/env";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { Body, ErrorText } from "@/shared/ui/Screen";
import { shareText } from "@/shared/ui/shareText";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { showToast } from "@/shared/ui/toast";
import { TextLink } from "@/shared/ui/TextLink";
import { spacing, usePalette } from "@/shared/ui/theme";
import type { AccessCodeRecord } from "../data/userAdminRepository";
import { accessCodeMessage, CODE_STATE, codeFacts, errorText } from "../domain/accessCode";

/** O código em si: ver, copiar (só o código) e compartilhar (a mensagem pronta). */
export function CodeReveal({ code, value }: { code: Pick<AccessCodeRecord, "id" | "type" | "expiresAt">; value: string }) {
  const p = usePalette();
  const [error, setError] = useState<string | null>(null);
  const copy = useGuardedAction(async () => {
    try {
      await Clipboard.setStringAsync(value, { android: { isSensitive: true } });
      showToast("Código copiado.");
    } catch (e) {
      setError(errorText(e, "Não foi possível copiar o código."));
    }
  });
  const share = useGuardedAction(async () => {
    try {
      // O modo vem do próprio código, não do tipo escolhido no formulário.
      const how = await shareText("Código de acesso ao Ponto Helô", accessCodeMessage({ code: value, type: code.type, expiresAt: code.expiresAt, homeUrl: `${API_URL}/` }));
      if (how !== "dismissed") showToast(how === "shared" ? "Código compartilhado." : "Mensagem pronta copiada.");
    } catch (e) {
      setError(errorText(e, "Não foi possível compartilhar o código."));
    }
  });
  return (
    <View style={styles.reveal}>
      <Text testID={`codigo-${code.id}`} selectable accessibilityLabel={`Código ${value.split("").join(" ")}`} style={[styles.code, { color: p.text }]}>{value}</Text>
      <View style={styles.actions}>
        <View style={styles.grow}><ActionButton testID={`copiar-${code.id}`} label="Copiar" busy={copy.isRunning} onPress={() => void copy.trigger()} /></View>
        <View style={styles.grow}><ActionButton testID={`compartilhar-${code.id}`} label="Compartilhar" variant="primary" busy={share.isRunning} onPress={() => void share.trigger()} /></View>
      </View>
      <ErrorText onDismiss={() => setError(null)}>{error}</ErrorText>
    </View>
  );
}

/** Detalhes de um código. Só o disponível pode ser revisto; o usado e o cancelado dizem o que houve. */
export function AccessCodeSheet({ code, onClose, onCancelCode }: { code: AccessCodeRecord; onClose: () => void; onCancelCode: () => void }) {
  const available = code.state === "issued";
  return (
    <BottomSheet visible testID="detalhe-codigo" title="Código de acesso" onClose={onClose}>
      <StatusBadge testID="situacao-codigo" {...CODE_STATE[code.state]} />
      {available && code.shareCode ? <CodeReveal code={code} value={code.shareCode} /> : null}
      {available && !code.shareCode ? <Body muted>Este código foi gerado numa versão antiga e não pode ser revisto. Cancele e gere outro.</Body> : null}
      {codeFacts(code).map((fact) => <Body key={fact}>{fact}</Body>)}
      {available ? <TextLink testID={`cancelar-codigo-${code.id}`} label="Cancelar código" tone="danger" align="center" onPress={onCancelCode} /> : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  reveal: { gap: spacing.sm },
  actions: { flexDirection: "row", gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
  code: { fontSize: 22, fontWeight: "800", letterSpacing: 1.5, textAlign: "center", paddingVertical: spacing.sm },
});
