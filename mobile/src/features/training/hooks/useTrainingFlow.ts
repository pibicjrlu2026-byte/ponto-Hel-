import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { apiTrainingRepository, VERSION_CHANGED_STATUS, type TrainingRepository } from "../data/trainingRepository";
import {
  advance,
  applyFeedback,
  canContinue,
  currentStep,
  initialFlow,
  isLastStep,
  moduleEndingHere,
  retryFlow,
  selectOption,
  startFlow,
  stepModule,
  stepQuestion,
  withResult,
  type FlowState,
} from "../domain/flow";
import { protocolItems, protocolKey } from "../domain/protocols";
import type { ProtocolItem, TrainingProtocol } from "../domain/types";
import { useTrainingView } from "./useTrainingView";

const SUBMIT_ERROR = "Não foi possível enviar. Suas respostas continuam aqui; tente de novo.";
const VERSION_CHANGED_NOTICE = "O protocolo foi atualizado. Carregamos a nova versão.";

const isVersionChanged = (e: unknown) => e instanceof ApiError && e.status === VERSION_CHANGED_STATUS;

/** Rodada em andamento, só na memória: trocar de aba e voltar continua na mesma pergunta. */
let running: { uid: string; key: string; version: number; flow: FlowState } | null = null;
const NO_ITEMS: ProtocolItem[] = [];

export const forgetRunningFlow = () => {
  running = null;
};

/**
 * Formação em formato de jogo. As respostas ficam só na memória; o servidor
 * corrige cada pergunta na hora, recebe o início, o fim de cada módulo e o envio final.
 */
export function useTrainingFlow(repo: TrainingRepository = apiTrainingRepository, uid: string | null = null) {
  const { state: viewState, reload } = useTrainingView(repo);
  const [flow, setFlow] = useState<FlowState>(initialFlow);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const view = viewState.status === "ready" ? viewState.view : null;
  const items = useMemo(() => (view ? protocolItems(view) : NO_ITEMS), [view]);
  // Com um protocolo só, ele abre direto; com mais de um, a pessoa escolhe.
  const item = items.length === 1 ? items[0]! : (items.find((i) => protocolKey(i) === chosen) ?? null);
  const protocol: TrainingProtocol | null = item?.protocol ?? null;

  const version = protocol?.version ?? null;
  const key = protocol ? protocolKey({ protocol }) : "";
  const restored = useRef(false);
  useEffect(() => {
    if (!uid || items.length === 0 || restored.current) return;
    restored.current = true;
    const saved = running;
    if (saved?.uid !== uid || !items.some((i) => protocolKey(i) === saved.key && i.protocol.version === saved.version)) return;
    setChosen(saved.key);
    setFlow(saved.flow);
  }, [uid, items]);
  useEffect(() => {
    if (!uid || version === null) return;
    if (flow.phase === "playing") running = { uid, key, version, flow };
    else if (flow.phase === "result") forgetRunningFlow();
  }, [uid, key, version, flow]);

  /** Saiu de propósito: a próxima vez começa do zero. */
  const abandon = () => {
    forgetRunningFlow();
    setFlow(initialFlow);
  };

  const open = (id: string) => {
    setError(null);
    setNotice(null);
    setFlow(initialFlow);
    setChosen(id);
  };
  /** Volta para a lista de formações, já com o que acabou de ser concluído. */
  const backToList = () => {
    abandon();
    setChosen(null);
    void reload();
  };

  const ref = { ...(protocol?.id ? { protocolId: protocol.id } : {}), version: version ?? 0 };
  const track = (moduleId?: string) => {
    if (protocol) void repo.progress(ref, moduleId).catch(() => undefined);
  };

  const restartAfterVersionChange = async () => {
    abandon();
    setNotice(VERSION_CHANGED_NOTICE);
    await reload();
  };

  const start = () => {
    if (!protocol) return;
    setError(null);
    setNotice(null);
    setFlow(startFlow(protocol));
    track();
  };

  const choose = (option: number) => setFlow((s) => selectOption(s, option));

  const step = currentStep(flow);
  const module = protocol && step ? stepModule(protocol, step) : undefined;
  const question = protocol && step ? stepQuestion(protocol, step) : undefined;

  const check = useGuardedAction(async () => {
    if (!protocol || !module || !question || flow.selected === null || flow.feedback) return;
    const option = flow.selected;
    try {
      const r = await repo.check(ref, module.id, question.id, option);
      setFlow((s) => applyFeedback(protocol, s, { correct: r.correct, answer: r.answer }));
    } catch (e) {
      if (isVersionChanged(e)) await restartAfterVersionChange();
      // Sem internet ou servidor antigo: a resposta vale no envio, sem correção agora.
      else setFlow((s) => applyFeedback(protocol, s, { correct: null, answer: null }));
    }
  });

  const submit = useGuardedAction(async () => {
    if (!protocol) return;
    setError(null);
    try {
      const result = await repo.submit(ref, flow.answers);
      setFlow((s) => withResult(s, result));
    } catch (e) {
      if (isVersionChanged(e)) await restartAfterVersionChange();
      else setError(e instanceof ApiError && e.status >= 400 && e.status < 500 ? e.message : SUBMIT_ERROR);
    }
  });

  /** Continuar: passa a lição ou a pergunta corrigida; no último passo, envia. */
  const next = () => {
    if (!protocol || flow.phase !== "playing" || !canContinue(flow)) return;
    const ending = moduleEndingHere(protocol, flow);
    if (ending) track(ending);
    if (isLastStep(flow)) void submit.trigger();
    else setFlow(advance);
  };

  const retry = () => {
    if (!protocol) return;
    setError(null);
    setFlow(retryFlow(protocol));
    track();
  };

  return {
    viewState,
    reload,
    protocol,
    item,
    items,
    history: view?.history ?? [],
    status: view?.status ?? null,
    open,
    backToList,
    flow,
    step,
    module,
    question,
    error,
    notice,
    start,
    abandon,
    choose,
    check: check.trigger,
    checking: check.isRunning,
    next,
    submitting: submit.isRunning,
    retry,
  };
}
