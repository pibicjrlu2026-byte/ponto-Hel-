import { useEffect } from "react";
import { defaultLockService } from "@/features/disguise/data/defaultLockService";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { profileCheck } from "@/features/auth/domain/profileAccess";
import { useTeam } from "@/features/team/hooks/useTeam";
import { useAppMode } from "../hooks/AppModeContext";
import { deviceModeFor } from "../domain/appMode";

/**
 * A conta manda no modo do aparelho: se uma usuária entra num celular marcado
 * como estabelecimento, o disfarce é ligado (e o código, criado) na hora. A
 * conta da equipe do projeto não tem disfarce: o aparelho abre direto, como o
 * do estabelecimento. Conta pessoal espera saber se é da equipe antes de trocar.
 */
export function ModeSync() {
  const { profile } = useAuth();
  const { team, known } = useTeam();
  const { mode, chooseMode } = useAppMode();
  useEffect(() => {
    if (!profile || profileCheck.pending || !known) return;
    const target = deviceModeFor(profile.role, team);
    if (target === mode) return;
    // Virou pesquisadora num celular com disfarce: o código da calculadora é apagado (a equipe não tem disfarce).
    if (team && mode === "user") void defaultLockService.reset().catch(() => undefined);
    void chooseMode(target);
  }, [profile, team, known, mode, chooseMode]);
  return null;
}
