import { useEffect, useRef, useState } from "react";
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
import type { TrainingProtocol } from "../domain/types";
import { useTrainingView } from "./useTrainingView";

const SUBMIT_ERROR = "Não foi possível enviar. Suas respostas continuam aqui; tente de novo.";
const VERSION_CHANGED_NOTICE = "O protocolo foi atualizado. Carregamos a nova versão.";

const isVersionChanged = (e: unknown) => e instanceof ApiError && e.status === VERSION_CHANGED_STATUS;

/** Rodada em andamento, só na memória: trocar de aba e voltar continua na mesma pergunta. */
let running: { uid: string; version: number; flow: FlowState } | null = null;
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
  const protocol: TrainingProtocol | null = viewState.status === "ready" ? viewState.view.protocol : null;

  const version = protocol?.version ?? null;
  const restored = useRef(false);
  useEffect(() => {
    if (!uid || version === null || restored.current) return;
    restored.current = true;
    if (running?.uid === uid && running.version === version) setFlow(running.flow);
  }, [uid, version]);
  useEffect(() => {
    if (!uid || version === null) return;
    if (flow.phase === "playing") running = { uid, version, flow };
    else if (flow.phase === "result") forgetRunningFlow();
  }, [uid, version, flow]);

  /** Saiu de propósito: a próxima vez começa do zero. */
  const abandon = () => {
    forgetRunningFlow();
    setFlow(initialFlow);
  };

  const track = (moduleId?: string) => {
    if (protocol) void repo.progress(protocol.version, moduleId).catch(() => undefined);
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
      const r = await repo.check(protocol.version, module.id, question.id, option);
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
      const result = await repo.submit(protocol.version, flow.answers);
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
    status: viewState.status === "ready" ? viewState.view.status : null,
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
