import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { firestorePartnerRepository, type PartnerRepository } from "../data/partnerRepository";
import type { MyPoint } from "../domain/pointForm";

export type MyPointState = { status: "loading" } | { status: "ready"; point: MyPoint | null };

/** Ponto do estabelecimento para o início; recarrega ao voltar de "Dados do ponto". */
export function useMyPoint(repo: PartnerRepository = firestorePartnerRepository) {
  const { user } = useAuth();
  const [state, setState] = useState<MyPointState>({ status: "loading" });
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let alive = true;
      void repo
        .load(user.uid)
        .catch(() => null)
        .then((point) => alive && setState({ status: "ready", point }));
      return () => {
        alive = false;
      };
    }, [user, repo]),
  );
  return { uid: user?.uid ?? null, state };
}
