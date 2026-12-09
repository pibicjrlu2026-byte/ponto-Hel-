import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { inviteExpiresAt, type CreatedInvite } from "@/features/contacts/domain/invite";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { confirmDialog } from "@/shared/ui/confirm";
import { firestoreTeamRepository, type TeamRepository } from "../data/teamRepository";
import type { StaffMember } from "../domain/team";

/** Equipe do ponto, para a dona: convida, lista e remove. */
export function useTeam(pointName: string, repo: TeamRepository = firestoreTeamRepository) {
  const { user } = useAuth();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (user) setStaff(await repo.listStaff(user.uid).catch(() => []));
  }, [user, repo]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const invite = useGuardedAction(async () => {
    if (!user) return;
    setError(null);
    try {
      const code = await repo.createInvite(user.uid, pointName);
      setCreated({ code, expiresAt: inviteExpiresAt(Date.now()) });
    } catch {
      setError("Não foi possível criar o convite.");
    }
  });

  const remove = async (member: StaffMember) => {
    const ok = await confirmDialog({
      title: `Remover ${member.name}?`,
      message: "A pessoa deixa de receber os alertas do ponto.",
      confirmLabel: "Remover",
    });
    if (!ok) return;
    setError(null);
    await repo.remove(member.uid).catch(() => setError("Não foi possível remover. Confira a conexão."));
    await refresh();
  };

  return { staff, created, error, invite, remove };
}
