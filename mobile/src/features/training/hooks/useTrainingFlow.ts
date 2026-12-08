import { useState } from "react";
import { ApiError } from "@/shared/api/client";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { apiTrainingRepository, VERSION_CHANGED_STATUS, type TrainingRepository } from "../data/trainingRepository";
import {
  currentModule,
  initialFlow,
  isLastModule,
  moduleAnswered,
  nextStep,
  retryFlow,
  selectAnswer,
  startFlow,
  withResult,
  type FlowState,
} from "../domain/flow";
import type { TrainingProtocol } from "../domain/types";
import { useTrainingView } from "./useTrainingView";

const SUBMIT_ERROR = "Não foi possível enviar as respostas. Suas respostas continuam aqui; tente de novo.";
const VERSION_CHANGED_NOTICE = "O protocolo foi atualizado enquanto você fazia a formação. Carregamos a nova versão.";

const isVersionChanged = (e: unknown) => e instanceof ApiError && e.status === VERSION_CHANGED_STATUS;

/**
 * Formação passo a passo. As respostas ficam só na memória; o servidor recebe
 * o início, o fim de cada módulo (sem as respostas) e o envio final.
 */
export function useTrainingFlow(repo: TrainingRepository = apiTrainingRepository) {
  const { state: viewState, reload } = useTrainingView(repo);
  const [flow, setFlow] = useState<FlowState>(initialFlow);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const protocol: TrainingProtocol | null = viewState.status === "ready" ? viewState.view.protocol : null;

  const track = (moduleId?: string) => {
    if (protocol) void repo.progress(protocol.version, moduleId).catch(() => undefined);
  };

  const restartAfterVersionChange = async () => {
    setFlow(initialFlow);
    setNotice(VERSION_CHANGED_NOTICE);
    await reload();
  };

  const start = () => {
    setError(null);
    setFlow(startFlow);
    track();
  };

  const choose = (questionId: string, option: number) => {
    const module = protocol && currentModule(protocol, flow);
    if (module) setFlow((s) => selectAnswer(s, module.id, questionId, option));
  };

  const module = protocol ? currentModule(protocol, flow) : undefined;
  const canAdvance = flow.phase !== "questions" || (module !== undefined && moduleAnswered(module, flow.answers));
  const atSubmit = protocol !== null && flow.phase === "questions" && isLastModule(protocol, flow);

  const next = () => {
    if (!protocol || !canAdvance || atSubmit) return;
    if (flow.phase === "questions" && module) track(module.id);
    setFlow((s) => nextStep(protocol, s));
  };

  const submit = useGuardedAction(async () => {
    if (!protocol || !atSubmit || !canAdvance) return;
    setError(null);
    if (module) track(module.id);
    try {
      const result = await repo.submit(protocol.version, flow.answers);
      setFlow((s) => withResult(s, result));
    } catch (e) {
      if (isVersionChanged(e)) await restartAfterVersionChange();
      else setError(e instanceof ApiError && e.status >= 400 && e.status < 500 ? e.message : SUBMIT_ERROR);
    }
  });

  const retry = () => {
    setError(null);
    setFlow(retryFlow());
    track();
  };

  return {
    viewState,
    reload,
    protocol,
    status: viewState.status === "ready" ? viewState.view.status : null,
    flow,
    module,
    canAdvance,
    atSubmit,
    error,
    notice,
    start,
    choose,
    next,
    submit: submit.trigger,
    submitting: submit.isRunning,
    retry,
  };
}
