import { useCallback, useEffect, useState } from "react";
import { apiTrainingRepository, type TrainingRepository } from "../data/trainingRepository";
import type { TrainingView } from "../domain/types";

export type TrainingViewState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; view: TrainingView };

const LOAD_ERROR = "Não foi possível carregar a formação. Confira a conexão e tente de novo.";

/** Protocolo atual e situação do ponto (GET /api/training). */
export function useTrainingView(repo: TrainingRepository = apiTrainingRepository) {
  const [state, setState] = useState<TrainingViewState>({ status: "loading" });

  const reload = useCallback(async () => {
    setState({ status: "loading" });
    try {
      setState({ status: "ready", view: await repo.load() });
    } catch {
      setState({ status: "error", message: LOAD_ERROR });
    }
  }, [repo]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { state, reload };
}
