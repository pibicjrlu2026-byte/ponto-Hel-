import { ListRow } from "@/shared/ui/ListRow";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import type { Draft } from "../data/drafts";
import { STEPS } from "../domain/registrationSteps";

/** Cadastro não finalizado, na mesma linha dos pontos, com a etiqueta "Rascunho". */
export function DraftRow({ draft, onOpen }: { draft: Draft; onOpen: (id: string) => void }) {
  const author = draft.mine ? "por você" : `por ${draft.createdByName}`;
  const place = draft.local ? " • só neste aparelho" : "";
  return (
    <ListRow
      testID={`rascunho-${draft.id}`}
      title={draft.name || "Ponto sem nome"}
      subtitle={`Parou em ${STEPS[draft.step] ?? STEPS[0]} • ${author}${place}`}
      badge={<StatusBadge text="Rascunho" tone="warning" />}
      action="Continuar"
      onPress={() => onOpen(draft.id)}
    />
  );
}
