import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { REASON_MAX_LENGTH } from "@/features/admin/domain/decision";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { showToast } from "@/shared/ui/toast";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { leaveMissingPoint } from "../data/missingPoint";
import { registryApi } from "../data/registryApi";
import { registryChanged } from "../data/registryEvents";
import { editRows, type PendingEdit, type RegistryItem } from "../domain/registry";
import { RegistryBadge } from "./RegistryBadge";

type Props = { item: RegistryItem; edit: PendingEdit; onClose: () => void; onOpenPoint: () => void };

/** Ponto aprovado que pediu para mudar os dados: o que está no mapa e o que passaria a valer. */
export function EditReview({ item, edit, onClose, onOpenPoint }: Props) {
  const p = usePalette();
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const decide = useGuardedAction(async (approved: boolean) => {
    setError(null);
    try {
      await registryApi.decideEdit({ pointId: item.id, approved, requestedAt: edit.requestedAt, reason: reason.trim() });
      registryChanged();
      showToast(approved ? "Edição aprovada. O mapa já usa os dados novos." : "Edição recusada. O mapa não mudou.");
      onClose();
    } catch (e) {
      if (leaveMissingPoint(e, item.id, onClose)) return;
      setRefusing(false);
      registryChanged();
      setError(e instanceof Error && e.message ? e.message : "Não foi possível salvar a decisão.");
    }
  });
  return (
    <BottomSheet
      visible
      testID={`edicao-${item.id}`}
      title={`Revisar edição de ${item.name}`}
      onClose={onClose}
      busy={decide.isRunning}
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <ActionButton testID={`aprovar-edicao-${item.id}`} label="Aprovar edição" variant="primary" busy={decide.isRunning} busyLabel="Salvando…" onPress={() => void decide.trigger(true)} />
          <TextLink testID={`recusar-edicao-${item.id}`} label="Recusar edição" align="center" tone="danger" onPress={() => setRefusing(true)} />
        </>
      }
    >
      <RegistryBadge item={item} />
      <Body muted>O mapa continua com os dados de antes até você aprovar.</Body>
      {editRows(item, edit).map((row) => (
        <View key={row.label} style={[styles.row, { borderColor: p.border }]}>
          <Text style={[styles.label, { color: p.muted }]}>{row.label}</Text>
          <Text style={[styles.before, { color: p.muted }]}>{`Antes: ${row.before}`}</Text>
          <Text style={[styles.after, { color: p.text }]}>{`Depois: ${row.after}`}</Text>
        </View>
      ))}
      <TextLink testID={`abrir-ponto-${item.id}`} label="Abrir o ponto como está no mapa" onPress={onOpenPoint} />
      <ConfirmModal
        testID={`motivo-edicao-${item.id}`}
        visible={refusing}
        tone="danger"
        title="Recusar a edição?"
        message="O mapa fica como está e o ponto recebe o motivo. Ele pode corrigir e pedir de novo."
        confirmLabel="Recusar edição"
        busy={decide.isRunning}
        busyLabel="Salvando…"
        confirmDisabled={!reason.trim()}
        onConfirm={() => void decide.trigger(false)}
        onCancel={() => setRefusing(false)}
      >
        <Field testID={`motivo-recusa-edicao-${item.id}`} label="Motivo" value={reason} onChangeText={setReason} maxLength={REASON_MAX_LENGTH} multiline />
      </ConfirmModal>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: 4 },
  label: { fontSize: 13, fontWeight: "700" },
  before: { fontSize: 15, lineHeight: 21 },
  after: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
});
