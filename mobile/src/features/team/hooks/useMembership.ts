import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { inviteErrorMessage } from "@/features/contacts/domain/invite";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { confirmDialog } from "@/shared/ui/confirm";
import { firestoreTeamRepository, type TeamRepository } from "../data/teamRepository";
import type { Membership } from "../domain/team";

export type MembershipState = { status: "loading" } | { status: "none" } | { status: "member"; membership: Membership };

/** Ponto em que a pessoa trabalha (staff/{uid}). */
export function useMembershipState(repo: TeamRepository = firestoreTeamRepository) {
  const { user } = useAuth();
  const [state, setState] = useState<MembershipState>({ status: "loading" });

  const refresh = useCallback(async () => {
    if (!user) return setState({ status: "none" });
    const membership = await repo.membership(user.uid).catch(() => null);
    setState(membership ? { status: "member", membership } : { status: "none" });
  }, [user, repo]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { state, refresh };
}

/** Tela "Equipe de um ponto": entrar com o código ou sair. */
export function useMembership(repo: TeamRepository = firestoreTeamRepository) {
  const { user, profile } = useAuth();
  const { state, refresh } = useMembershipState(repo);
  const [codeInput, setCodeInput] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const join = useGuardedAction(async () => {
    if (!user || !profile) return;
    setError(null);
    try {
      const pointName = await repo.acceptInvite(codeInput, user.uid, profile.name);
      setMessage(`Pronto: você faz parte da equipe de ${pointName}.`);
      setCodeInput("");
      await refresh();
    } catch (e) {
      setError(inviteErrorMessage(e));
    }
  });

  const leave = useGuardedAction(async () => {
    if (!user || state.status !== "member") return;
    const ok = await confirmDialog({
      title: "Sair da equipe?",
      message: `Você deixa de receber os alertas de ${state.membership.pointName}.`,
      confirmLabel: "Sair",
    });
    if (!ok) return;
    setError(null);
    try {
      await repo.remove(user.uid);
      setMessage("Você saiu da equipe.");
      await refresh();
    } catch {
      setError("Não foi possível sair agora. Confira a conexão.");
    }
  });

  return { ready: Boolean(user && profile), state, codeInput, setCodeInput, message, error, join, leave };
}
