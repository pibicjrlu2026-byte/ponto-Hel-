import { useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { firestoreShopInviteRepository, type ShopInviteRepository } from "../data/shopInviteRepository";
import { normalizeInviteCode, shopInviteErrorMessage, type ShopInvite } from "../domain/shopInvite";

/** Estabelecimento usa o código da equipe de campo e recebe os dados para preencher. */
export function useShopInvite(onClaimed: (invite: ShopInvite) => void, repo: ShopInviteRepository = firestoreShopInviteRepository) {
  const { user } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const apply = useGuardedAction(async () => {
    if (!user) return;
    const normalized = normalizeInviteCode(code);
    if (!normalized) return setError("Digite o código.");
    try {
      const invite = await repo.claim(normalized, user.uid);
      setError(null);
      setMessage("Código aceito. Confira os dados e marque a localização.");
      onClaimed(invite);
    } catch (e) {
      setError(shopInviteErrorMessage(e));
    }
  });

  return { code, setCode, error, message, apply };
}
