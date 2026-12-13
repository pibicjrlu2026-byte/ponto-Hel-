import { StyleSheet, Text } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, SectionTitle } from "@/shared/ui/Screen";
import { usePalette } from "@/shared/ui/theme";
import { useResearchersAdmin } from "../hooks/useResearchersAdmin";

function Name({ children }: { children: string }) {
  const palette = usePalette();
  return <Text style={[styles.name, { color: palette.text }]}>{children}</Text>;
}

/** Admin libera, recusa e retira o papel de pesquisadora (coleta em campo). */
export function ResearchersAdmin() {
  const a = useResearchersAdmin();
  return (
    <>
      <SectionTitle>Pesquisadoras da coleta em campo</SectionTitle>
      <ErrorText onDismiss={a.dismissError}>{a.error}</ErrorText>
      {a.requests.length === 0 ? <Body muted>Nenhum pedido de acesso.</Body> : null}
      {a.requests.map((r) => (
        <Card key={r.uid}>
          <Name>{r.name}</Name>
          {r.school ? <Body muted>{r.school}</Body> : null}
          <ActionButton label={`Liberar ${r.name}`} variant="primary" onPress={() => void a.grant(r)} />
          <ActionButton label="Recusar pedido" variant="danger" onPress={() => void a.deny(r)} />
        </Card>
      ))}
      {a.researchers.map((p) => (
        <Card key={p.uid}>
          <Name>{p.name}</Name>
          <ActionButton label="Retirar acesso" variant="danger" accessibilityHint={`Retira o acesso de ${p.name} à coleta`} onPress={() => void a.revoke(p)} />
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({ name: { fontSize: 18, fontWeight: "700" } });
