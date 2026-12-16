import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { fieldworkApi } from "@/features/fieldwork/data/fieldworkApi";
import { readFieldPosition } from "@/features/fieldwork/data/fieldPosition";
import type { Position } from "@/features/fieldwork/domain/visit";
import { randomId } from "@/shared/crypto";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { isRefusal, registrationQueue } from "../data/registrationQueue";
import { registryApi } from "../data/registryApi";
import { registryChanged } from "../data/registryEvents";
import { emptyRegistration, fromRegistration, registrationProblem, toRegistration, type RegistrationForm } from "../domain/registry";

export type Outcome = { kind: "sent" | "saved"; name: string; note: string | null };
/** Só um começo para o campo, que dá para mudar. O nome do território ("Parte alta de…") não é cidade e estragava o endereço. */
const CITY = "Maceió";
const STATE = "AL";

type Draft = { uid: string; id: string; form: RegistrationForm; position: Position | null; owner: { uid: string; name: string } | null };
/** Cadastro começado e não enviado: sair da tela e voltar continua de onde parou. Só na memória. */
let unfinished: Draft | null = null;

/** Formulário único. Tenta enviar; sem internet, guarda no aparelho com a mesma chave. */
export function useRegistrationForm(draftId: string | null) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const blank = () => emptyRegistration(CITY, STATE);
  const [kept] = useState(() => (!draftId && unfinished && unfinished.uid === uid ? unfinished : null));
  const [resumed, setResumed] = useState(kept !== null);
  const [form, setForm] = useState<RegistrationForm>(() => kept?.form ?? blank());
  const [position, setPosition] = useState<Position | null>(kept?.position ?? null);
  const [owner, setOwner] = useState<{ uid: string; name: string } | null>(kept?.owner ?? null);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Uma chave por formulário: tocar duas vezes ou reenviar não cria dois pontos.
  const id = useRef(draftId ?? kept?.id ?? randomId());

  useEffect(() => {
    if (draftId || !uid) return;
    const started = !outcome && (position !== null || owner !== null || JSON.stringify(form) !== JSON.stringify(emptyRegistration(CITY, STATE)));
    unfinished = started ? { uid, id: id.current, form, position, owner } : null;
  }, [draftId, uid, form, position, owner, outcome]);

  useEffect(() => {
    if (!uid || !draftId) return;
    let alive = true;
    void registrationQueue(uid).list().then((items) => {
      const draft = items.find((i) => i.id === draftId);
      if (!alive || !draft) return;
      setForm(fromRegistration(draft));
      if (draft.coordinates) setPosition({ latitude: draft.coordinates.lat, longitude: draft.coordinates.lng, accuracy: draft.accuracy });
      setError(draft.problem ?? null);
    }).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [uid, draftId]);

  const setField = <K extends keyof RegistrationForm>(key: K) => (value: RegistrationForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const locate = useGuardedAction(async () => {
    const here = await readFieldPosition().catch(() => null);
    if (!here) return setError("Libere a localização e tente de novo em lugar aberto.");
    setError(null);
    setPosition(here);
  });

  /** true: pode abrir a confirmação. */
  const check = () => {
    const problem = registrationProblem(form);
    setError(problem);
    return problem === null;
  };

  const save = useGuardedAction(async () => {
    if (!uid) return;
    const data = toRegistration(id.current, form, position, Date.now(), owner?.uid);
    const queue = registrationQueue(uid);
    let result: Outcome;
    try {
      await registryApi.register(data);
      await queue.remove(data.id).catch(() => undefined);
      const invite = data.email && !data.ownerUid
        ? await fieldworkApi.sendInvite(data.id).then((r) => `Convite enviado para ${r.email}.`, () => "O convite por e-mail não saiu agora. Depois da validação, abra o ponto na lista para enviar de novo.")
        : null;
      result = { kind: "sent", name: data.name, note: invite };
    } catch (e) {
      if (isRefusal(e)) return setError(e.message);
      try {
        await queue.add(data);
      } catch {
        return setError("Sem conexão, e não foi possível guardar no aparelho. Tente de novo.");
      }
      result = { kind: "saved", name: data.name, note: null };
    }
    setError(null);
    setOutcome(result);
    registryChanged();
  });

  const restart = () => {
    id.current = randomId();
    setForm(blank());
    setPosition(null);
    setOwner(null);
    setError(null);
    setOutcome(null);
    setResumed(false);
  };

  return { resumed, form, setField, position, owner, setOwner, error, outcome, locate, check, save, restart };
}
