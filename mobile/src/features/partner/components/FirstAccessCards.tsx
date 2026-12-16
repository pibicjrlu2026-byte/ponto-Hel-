import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { ACCOUNT_TYPES } from "@/features/auth/domain/accountTypes";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Checkbox } from "@/shared/ui/Checkbox";
import { Body, Card, ErrorText } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { fontSize, usePalette } from "@/shared/ui/theme";
import { startPartner, type FirstAccess } from "../data/firstAccess";

/** Primeiro acesso com a senha da equipe: aceitar os termos e, de preferência, trocar a senha. */
export function FirstAccessCards({ access }: { access: FirstAccess | null }) {
  const p = usePalette();
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [later, setLater] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accept = useGuardedAction(async () => {
    if (!access) return;
    setError(null);
    await startPartner(access.uid, { consent: true }).catch(() => setError("Não foi possível salvar. Confira a internet e tente de novo."));
  });
  if (access?.needsConsent) {
    return (
      <Card highlighted testID="primeiro-acesso-termos">
        <Text style={[styles.title, { color: p.text }]}>A equipe criou esta conta para o ponto</Text>
        <Body muted>{ACCOUNT_TYPES.company.consentText}</Body>
        <Checkbox testID="primeiro-acesso-consent" label="Li e concordo com os termos" checked={agreed} onChange={setAgreed} />
        <ErrorText>{error}</ErrorText>
        <ActionButton testID="primeiro-acesso-aceitar" label="Continuar" variant="primary" disabled={!agreed} busy={accept.isRunning} busyLabel="Salvando…" onPress={() => void accept.trigger()} />
      </Card>
    );
  }
  if (!access?.temporaryPassword || later) return null;
  return (
    <Card highlighted testID="primeiro-acesso-senha">
      <Text style={[styles.title, { color: p.text }]}>Troque a senha que a equipe entregou</Text>
      <Body muted>Quem cadastrou o ponto viu essa senha. Recomendamos criar uma só sua.</Body>
      <ActionButton testID="primeiro-acesso-trocar" label="Trocar a senha" variant="primary" onPress={() => router.push("/estabelecimento")} />
      <TextLink testID="primeiro-acesso-depois" label="Agora não" align="center" onPress={() => setLater(true)} />
    </Card>
  );
}

const styles = StyleSheet.create({ title: { fontSize: fontSize.body, fontWeight: "700" } });
