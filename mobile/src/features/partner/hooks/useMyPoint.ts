import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { firestorePartnerRepository } from "../data/partnerRepository";
import type { PartnerRepository } from "../domain/partnerRepository";
import { pointErrorMessage } from "../domain/pointErrors";
import type { MyPoint } from "../domain/pointForm";

export type MyPointState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; point: MyPoint | null };

/** Ponto do estabelecimento para o início; recarrega ao voltar de "Dados do ponto". */
export function useMyPoint(repo: PartnerRepository = firestorePartnerRepository) {
  const { user } = useAuth();
  const [state, setState] = useState<MyPointState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let alive = true;
      repo.load(user.uid).then(
        (point) => alive && setState({ status: "ready", point }),
        // Erro de leitura não vira "sem cadastro" (issue #178).
        (e: unknown) => alive && setState((s) => (s.status === "ready" ? s : { status: "error", message: pointErrorMessage(e, "load") })),
      );
      return () => {
        alive = false;
      };
    }, [user, repo, attempt]),
  );
  const retry = () => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  };
  return { uid: user?.uid ?? null, state, retry };
}
