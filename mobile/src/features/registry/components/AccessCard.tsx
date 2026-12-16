import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { DocumentId, formatDocument } from "@/features/auth/domain/documentId";
import { API_URL } from "@/shared/config/env";
import { formatCnpj } from "@/shared/format/cnpj";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, Field } from "@/shared/ui/Screen";
import { shareText } from "@/shared/ui/shareText";
import { spacing, usePalette } from "@/shared/ui/theme";
import { pointAccessApi, type PointAccess } from "../data/pointAccessApi";
import { registryChanged } from "../data/registryEvents";

const loginOf = (a: PointAccess) => (a.document ? formatCnpj(a.document) : "CPF de quem responde pelo ponto");

/** Login e senha provisória do ponto, para entregar a quem responde por ele. */
export function AccessCard({ name, access }: { name: string; access: PointAccess }) {
  const p = usePalette();
  const [notice, setNotice] = useState<string | null>(null);
  const copy = useGuardedAction(async () => {
    await Clipboard.setStringAsync(access.password, { android: { isSensitive: true } }).then(() => setNotice("Senha copiada."), () => setNotice("Não foi possível copiar."));
  });
  const share = useGuardedAction(async () => {
    const text = `${name} já está cadastrado no Ponto Helô.\n\nEntre em ${API_URL}/app/\nLogin: ${loginOf(access)}\nSenha do primeiro acesso: ${access.password}\n\nDepois de entrar, troque a senha em Dados do ponto.`;
    const how = await shareText("Acesso ao Ponto Helô", text).catch(() => null);
    setNotice(how === "copied" ? "Mensagem copiada. Cole na conversa com o ponto." : how === "shared" ? "Acesso compartilhado." : how === null ? "Não foi possível compartilhar." : null);
  });
  return (
    <Card highlighted testID="acesso-ponto">
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Acesso do ponto</Text>
      <Body>{`Login: ${loginOf(access)}`}</Body>
      <Text selectable accessibilityLabel={`Senha ${access.password.split("").join(" ")}`} style={[styles.password, { color: p.text }]}>{access.password}</Text>
      <Body muted>Esta senha some daqui quando o ponto entrar pela primeira vez.</Body>
      <View style={styles.actions}>
        <View style={styles.grow}><ActionButton testID="acesso-copiar" label="Copiar senha" busy={copy.isRunning} onPress={() => void copy.trigger()} /></View>
        <View style={styles.grow}><ActionButton testID="acesso-compartilhar" label="Compartilhar" variant="primary" busy={share.isRunning} onPress={() => void share.trigger()} /></View>
      </View>
      {notice ? <View accessibilityLiveRegion="polite"><Body>{notice}</Body></View> : null}
    </Card>
  );
}

/** Mostra a senha provisória enquanto ninguém entrou; depois, nada. */
export function PendingAccess({ pointUid, name }: { pointUid: string; name: string }) {
  const [access, setAccess] = useState<PointAccess | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    pointAccessApi.read(pointUid).then((a) => alive && setAccess(a), () => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [pointUid]);
  if (failed) return <Body muted>Não deu para conferir se há senha de primeiro acesso. Feche e abra de novo.</Body>;
  return access ? <AccessCard name={name} access={access} /> : null;
}

/** Local cadastrado sem CNPJ: gera o login depois, com CNPJ ou com o CPF de quem responde. */
export function IssueAccess({ id, name }: { id: string; name: string }) {
  const [document, setDocument] = useState("");
  const [access, setAccess] = useState<PointAccess | null>(null);
  const [error, setError] = useState<string | null>(null);
  const issue = useGuardedAction(async () => {
    const parsed = DocumentId.parse(document, ["cnpj", "cpf"]);
    if (!parsed) return setError("Confira o CNPJ ou o CPF.");
    setError(null);
    try {
      const created = await pointAccessApi.issue(id, parsed.digits);
      if (created) setAccess(created);
      else setError("Este ponto já tem conta e já entrou no app.");
      registryChanged();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Não foi possível gerar o acesso.");
    }
  });
  if (access) return <AccessCard name={name} access={access} />;
  return (
    <Card testID="gerar-acesso">
      <Body>Este local ainda não tem login. Informe o documento para criar a conta do ponto.</Body>
      <Field testID="gerar-acesso-documento" label="CNPJ, ou CPF de quem responde" value={document} onChangeText={(v) => setDocument(formatDocument(v, ["cnpj", "cpf"]))} keyboardType="number-pad" maxLength={18} />
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="gerar-acesso-enviar" label="Gerar acesso" variant="primary" disabled={!document.trim()} busy={issue.isRunning} busyLabel="Gerando…" onPress={() => void issue.trigger()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: "800" },
  password: { fontSize: 22, fontWeight: "800", letterSpacing: 1, textAlign: "center", paddingVertical: spacing.xs },
  actions: { flexDirection: "row", gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
});
