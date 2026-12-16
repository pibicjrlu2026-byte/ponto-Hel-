import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import { apiTrainingRepository, type TrainingRepository } from "../data/trainingRepository";
import { protocolItems } from "../domain/protocols";
import { homeTrainingCard, type HomeTrainingCard } from "../domain/statusText";
import { useTrainingView, type TrainingViewState } from "./useTrainingView";

/**
 * Situação da formação para o início do ponto: atualiza ao voltar da formação
 * e mantém o cartão na tela enquanto recarrega (sem piscar nem trocar de lugar).
 */
export function useTrainingStatus(repo: TrainingRepository = apiTrainingRepository) {
  const { state, reload } = useTrainingView(repo);
  const last = useRef<TrainingViewState>(state);
  if (state.status !== "loading") last.current = state;
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  const shown = state.status === "loading" ? last.current : state;
  const view = shown.status === "ready" ? shown.view : null;
  const card: HomeTrainingCard | null = view?.status && protocolItems(view).length > 0 ? homeTrainingCard(view.status) : null;
  return { state: shown, card, reload, trainingState: card ? (view?.status?.state ?? null) : null };
}
