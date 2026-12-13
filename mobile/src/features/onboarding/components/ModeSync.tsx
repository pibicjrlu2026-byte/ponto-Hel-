import { useEffect } from "react";
import { defaultLockService } from "@/features/disguise/data/defaultLockService";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useTeam } from "@/features/team/hooks/useTeam";
import { useAppMode } from "../hooks/AppModeContext";
import { deviceModeFor } from "../domain/appMode";

/**
 * A conta manda no modo do aparelho: se uma usuária entra num celular marcado
 * como estabelecimento, o disfarce é ligado (e o código, criado) na hora. A
 * conta pessoal com acesso de equipe não tem disfarce: abre como estabelecimento.
 * Conta pessoal espera saber se tem esse acesso antes de trocar o modo.
 */
export function ModeSync() {
  const { profile } = useAuth();
  const { team, known } = useTeam();
  const { mode, chooseMode } = useAppMode();
  useEffect(() => {
    if (!profile || !known) return;
    const target = deviceModeFor(profile.role, team);
    if (target === mode) return;
    // Virou pesquisadora num celular com disfarce: o código da calculadora é apagado (a equipe não tem disfarce).
    if (team && mode === "user") void defaultLockService.reset().catch(() => undefined);
    void chooseMode(target);
  }, [profile, team, known, mode, chooseMode]);
  return null;
}
