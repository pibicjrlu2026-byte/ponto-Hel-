import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { isTeam, teamKnown } from "../domain/team";

/** A conta pessoal tem acesso de equipe? `known` falso = ainda conferindo. */
export function useTeam(): { team: boolean; known: boolean } {
  const { profile, admin, profileChecked } = useAuth();
  const { status } = useResearcher();
  const role = profile?.role ?? null;
  return { team: isTeam(role, admin, status), known: teamKnown(role, admin, profileChecked, status) };
}
