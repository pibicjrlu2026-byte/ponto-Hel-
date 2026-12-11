import { useMemo, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { randomId } from "@/shared/crypto";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { firestoreFieldworkRepository, type FieldworkRepository } from "../data/fieldworkRepository";
import { readFieldPosition } from "../data/fieldPosition";
import { createVisitQueue, type VisitQueue } from "../data/visitQueue";
import { emptyVisitForm, toVisitData, visitFormProblem, type Position, type VisitForm } from "../domain/visit";
import { fieldworkApi } from "../data/fieldworkApi";
import { sendInvitesFor, type InviteSender } from "../useCases/sendInvites";
import { syncVisits } from "../useCases/syncVisits";

/** Formulário de visita: salva primeiro no aparelho e depois tenta enviar. */
export function useVisitForm(
  repo: FieldworkRepository = firestoreFieldworkRepository,
  queueFor: (uid: string) => VisitQueue = createVisitQueue,
  sendInvite: InviteSender = fieldworkApi.sendInvite,
) {
  const { user, profile } = useAuth();
  const queue = useMemo(() => (user ? queueFor(user.uid) : null), [user, queueFor]);
  const [form, setForm] = useState<VisitForm>(emptyVisitForm);
  const [position, setPosition] = useState<Position | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const setField = <K extends keyof VisitForm>(key: K) => (value: VisitForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const locate = useGuardedAction(async () => {
    const here = await readFieldPosition().catch(() => null);
    if (!here) return setError("Libere a localização e tente de novo em lugar aberto.");
    setError(null);
    setPosition(here);
  });

  const save = useGuardedAction(async () => {
    if (!user || !profile || !queue) return;
    const problem = visitFormProblem(form, position);
    setError(problem);
    setMessage(null);
    if (problem || !position) return;
    try {
      await queue.add({ id: randomId(), data: toVisitData(form, position, { uid: user.uid, name: profile.name }, Date.now()) });
    } catch {
      return setError("Não foi possível salvar no aparelho.");
    }
    setForm(emptyVisitForm());
    setPosition(null);
    const result = await syncVisits(queue, repo).catch(() => null);
    const sent = result && result.pending === 0;
    const invite = result ? await sendInvitesFor(result.sentItems, sendInvite) : null;
    setMessage(
      [sent ? "Visita enviada. Outra pessoa da equipe vai validar." : "Sem internet: visita salva no aparelho. Ela é enviada quando a conexão voltar.", invite]
        .filter(Boolean)
        .join(" "),
    );
  });

  return { form, setField, position, error, message, locate, save };
}
