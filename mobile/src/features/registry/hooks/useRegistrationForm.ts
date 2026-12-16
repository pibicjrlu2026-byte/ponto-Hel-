import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { readFieldPosition } from "@/features/fieldwork/data/fieldPosition";
import type { Position } from "@/features/fieldwork/domain/visit";
import { randomId } from "@/shared/crypto";
import { isValidCnpj } from "@/shared/format/cnpj";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { closeDraft, discardDraft, loadDrafts, saveDraft } from "../data/drafts";
import type { PointAccess } from "../data/pointAccessApi";
import { isRefusal, registrationQueue } from "../data/registrationQueue";
import { registryApi } from "../data/registryApi";
import { registryChanged } from "../data/registryEvents";
import { firstPendingStep, fromDraftForm, REVIEW_STEP, stepProblem, toDraftForm } from "../domain/registrationSteps";
import { emptyRegistration, fromRegistration, toRegistration, type RegistrationForm } from "../domain/registry";

export type Outcome = { kind: "sent" | "saved"; name: string; access: PointAccess | null };
/** Só um começo para o campo, que dá para mudar. O nome do território ("Parte alta de…") não é cidade e estragava o endereço. */
const CITY = "Maceió";
const STATE = "AL";
const blank = () => emptyRegistration(CITY, STATE);
const snapshot = (form: RegistrationForm, position: Position | null) => JSON.stringify([form, position]);

/**
 * Cadastro em etapas. Cada etapa concluída, sair da tela e informar o CNPJ
 * guardam o rascunho; enviar o cadastro o apaga. Sem internet, o envio fica no
 * aparelho com a mesma chave.
 */
export function useRegistrationForm(draftId: string | null) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [form, setForm] = useState<RegistrationForm>(blank);
  const [position, setPosition] = useState<Position | null>(null);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(draftId !== null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Uma chave por formulário: tocar duas vezes ou reenviar não cria dois pontos.
  const id = useRef(draftId ?? randomId());
  /** O que já está guardado: igual a isto, não há o que salvar. */
  const stored = useRef(snapshot(blank(), null));
  /** Enviado, ou correção de um cadastro que já está na fila: sem rascunho. */
  const closed = useRef(false);
  const now = useRef({ form, position, step });
  now.current = { form, position, step };

  const keep = useCallback(async () => {
    const { form: f, position: here, step: at } = now.current;
    const current = snapshot(f, here);
    if (!uid || closed.current || current === stored.current) return;
    stored.current = current;
    if (await saveDraft(uid, { id: id.current, step: at, form: toDraftForm(f), position: here })) setSaved(true);
    else stored.current = "";
  }, [uid]);

  useEffect(() => {
    if (!uid || !draftId) return;
    let alive = true;
    void (async () => {
      const refused = (await registrationQueue(uid).list().catch(() => [])).find((i) => i.id === draftId);
      const draft = refused ? null : (await loadDrafts(uid).catch(() => [])).find((d) => d.id === draftId);
      if (!alive) return;
      if (refused) {
        closed.current = true;
        setForm(fromRegistration(refused));
        if (refused.coordinates) setPosition({ latitude: refused.coordinates.lat, longitude: refused.coordinates.lng, accuracy: refused.accuracy });
        setError(refused.problem ?? null);
      } else if (draft) {
        const next = fromDraftForm(draft.form);
        stored.current = snapshot(next, draft.position);
        setForm(next);
        setPosition(draft.position);
        setStep(Math.min(draft.step, REVIEW_STEP));
        setSaved(true);
      } else setError("Este rascunho não foi encontrado. Ele pode ter sido enviado ou descartado.");
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [uid, draftId]);

  // Saiu da tela no meio do cadastro: guarda e atualiza a lista de rascunhos.
  useEffect(() => () => void keep().then(registryChanged), [keep]);
  const hasCnpj = isValidCnpj(form.cnpj);
  useEffect(() => {
    if (hasCnpj) void keep();
  }, [hasCnpj, keep]);

  const setField = <K extends keyof RegistrationForm>(key: K) => (value: RegistrationForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const locate = useGuardedAction(async () => {
    const here = await readFieldPosition().catch(() => null);
    if (!here) return setError("Libere a localização e tente de novo em lugar aberto.");
    setError(null);
    setPosition(here);
  });

  const goTo = (next: number) => {
    setError(null);
    setStep(next);
  };
  const next = () => {
    const problem = stepProblem(form, step);
    setError(problem);
    if (problem) return;
    const following = Math.min(step + 1, REVIEW_STEP);
    now.current = { form, position, step: following };
    void keep();
    setStep(following);
  };
  /** false: já está na primeira etapa. */
  const back = () => {
    if (step === 0 || outcome) return false;
    goTo(step - 1);
    return true;
  };

  const save = useGuardedAction(async () => {
    if (!uid) return;
    const pending = firstPendingStep(form);
    if (pending !== null) {
      setStep(pending);
      return setError(stepProblem(form, pending));
    }
    const data = toRegistration(id.current, form, position, Date.now());
    const queue = registrationQueue(uid);
    const refusedBefore = closed.current;
    closed.current = true;
    await closeDraft(uid, data.id);
    let result: Outcome;
    try {
      const { access } = await registryApi.register(data);
      await queue.remove(data.id).catch(() => undefined);
      result = { kind: "sent", name: data.name, access };
    } catch (e) {
      closed.current = refusedBefore;
      // A cópia do aparelho saiu: se a pessoa desistir agora, o rascunho volta a ser guardado.
      stored.current = "";
      if (isRefusal(e)) return setError(e.message);
      try {
        await queue.add(data);
      } catch {
        return setError("Sem conexão, e não foi possível guardar no aparelho. Tente de novo.");
      }
      closed.current = true;
      result = { kind: "saved", name: data.name, access: null };
    }
    setError(null);
    setOutcome(result);
    registryChanged();
  });

  /** true: apagado. */
  const discard = async (): Promise<boolean> => {
    if (!uid) return false;
    closed.current = true;
    try {
      await discardDraft(uid, id.current);
      registryChanged();
      return true;
    } catch {
      closed.current = false;
      setError("Não foi possível descartar. Confira a internet e tente de novo.");
      return false;
    }
  };

  const restart = () => {
    id.current = randomId();
    closed.current = false;
    stored.current = snapshot(blank(), null);
    setForm(blank());
    setPosition(null);
    setStep(0);
    setSaved(false);
    setError(null);
    setOutcome(null);
  };

  return { loading, step, saved, form, setField, position, error, outcome, locate, next, back, goTo, save, discard, restart };
}
