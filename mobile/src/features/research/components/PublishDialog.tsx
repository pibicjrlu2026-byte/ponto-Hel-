import { useState } from "react";
import { ApiError } from "@/shared/api/client";
import { randomId } from "@/shared/crypto";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { ErrorText, Field } from "@/shared/ui/Screen";
import { showToast } from "@/shared/ui/toast";
import { researchRepository } from "../data/researchRepository";
import type { LibrarySummary } from "../domain/protocolDraft";

export type Publishable = Pick<LibrarySummary, "id" | "name" | "publishedVersion">;
export const publishLabel = (e: Publishable) => (e.publishedVersion === null ? "Publicar protocolo" : "Relançar protocolo");

const CONFLICT = 409;
const ERROR = "Não foi possível publicar. Nada foi repetido: pode tentar de novo.";

/** Publicar ou relançar só acontece depois desta confirmação. Montado aberto; fechar descarta o pedido. */
export function PublishDialog({ entry, before, onDone, onClose }: { entry: Publishable; before?: () => Promise<unknown>; onDone: () => void; onClose: () => void }) {
  // Um id por abertura: tentar de novo depois de uma falha não publica duas vezes.
  const [requestId] = useState(randomId);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const first = entry.publishedVersion === null;
  const publish = useGuardedAction(async () => {
    try {
      await before?.();
      const { version } = await researchRepository.publishProtocol(entry.id, { reviewNote: note, expectedVersion: entry.publishedVersion, requestId });
      showToast(`Versão ${version} publicada. Os pontos de acolhimento têm 48 horas para fazer.`);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError && (e.status === CONFLICT || e.status === 422) ? e.message : ERROR);
    }
  });
  return (
    <ConfirmModal
      testID="confirmar-publicar"
      visible
      title={first ? `Publicar "${entry.name}"?` : `Relançar "${entry.name}"?`}
      message={
        first
          ? "Todos os pontos de acolhimento precisarão fazer este protocolo, porque a formação mudou. Quem já está ativo continua no mapa por até 48 horas para concluir. Depois disso, sai até terminar."
          : `Todos os pontos de acolhimento precisarão refazer o protocolo por conta da atualização na formação. Ele passa a ser a versão ${entry.publishedVersion! + 1}. Quem já está ativo continua no mapa por até 48 horas para concluir. Depois disso, sai até terminar.`
      }
      confirmLabel={first ? "Sim, publicar" : "Sim, relançar"}
      busy={publish.isRunning}
      busyLabel="Publicando…"
      onConfirm={() => void publish.trigger()}
      onCancel={onClose}
    >
      <Field testID="publicar-nota" label="O que mudou (aparece para os pontos)" value={note} onChangeText={setNote} maxLength={300} multiline />
      <ErrorText>{error}</ErrorText>
    </ConfirmModal>
  );
}
