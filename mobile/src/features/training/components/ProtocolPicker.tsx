import { StyleSheet, Text, View } from "react-native";
import { usePaged } from "@/shared/hooks/usePaged";
import { ActionButton } from "@/shared/ui/ActionButton";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { Body, Card, SectionTitle } from "@/shared/ui/Screen";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { itemText, protocolKey, protocolName } from "../domain/protocols";
import { formatDayMonth, statusCardText } from "../domain/statusText";
import type { CompletedProtocol, ProtocolItem, TrainingStatus } from "../domain/types";

/** Mais de um protocolo no ar: os pendentes vêm primeiro e em destaque. */
export function ProtocolPicker({ items, status, onOpen }: { items: ProtocolItem[]; status: TrainingStatus; onOpen: (id: string) => void }) {
  const p = usePalette();
  const paged = usePaged(items);
  const pending = items.filter((i) => i.pending).length;
  return (
    <View testID="formacoes" style={styles.list}>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Formações</Text>
      <Body>{statusCardText(status).title}</Body>
      {pending > 0 ? <Body muted>{pending === 1 ? "Falta 1 formação." : `Faltam ${pending} formações.`}</Body> : null}
      {paged.items.map((item) => (
        <Card key={protocolKey(item)} raised highlighted={item.pending}>
          <Text style={[styles.name, { color: p.text }]}>{protocolName(item)}</Text>
          <View style={[styles.tag, { backgroundColor: item.pending ? p.warningSurface : p.successSurface }]}>
            <Text style={[styles.tagText, { color: item.pending ? p.warning : p.success }]}>{item.pending ? "PENDENTE" : "EM DIA"}</Text>
          </View>
          <Body muted>{itemText(item)}</Body>
          {item.pending && item.protocol.reviewNote ? <Body>{item.protocol.reviewNote}</Body> : null}
          <ActionButton testID={`formacao-${protocolKey(item)}`} label={item.pending ? "Fazer agora" : "Rever"} variant={item.pending ? "primary" : "secondary"} onPress={() => onOpen(protocolKey(item))} />
        </Card>
      ))}
      <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
    </View>
  );
}

/** Tudo o que o ponto já concluiu, inclusive versões antigas. */
export function TrainingHistory({ history }: { history: readonly CompletedProtocol[] }) {
  const paged = usePaged(history);
  if (history.length === 0) return null;
  return (
    <View testID="formacoes-historico" style={styles.list}>
      <SectionTitle>Formações concluídas</SectionTitle>
      {paged.items.map((h) => (
        <Card key={`${h.protocolId}-${h.version}`}>
          <Body>{`${h.name} · v${h.version}`}</Body>
          <Body muted>{`Concluída em ${formatDayMonth(h.completedAt)} · nota ${h.score}%`}</Body>
        </Card>
      ))}
      <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, alignSelf: "stretch" },
  title: { fontSize: 28, fontWeight: "800" },
  name: { fontSize: 18, fontWeight: "800" },
  tag: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagText: { fontSize: 12, fontWeight: "800", letterSpacing: 0.4 },
});
