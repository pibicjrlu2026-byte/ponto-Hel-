import { useEffect } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { profileCheck } from "@/features/auth/domain/profileAccess";
import { useAppMode } from "../hooks/AppModeContext";

/**
 * A conta manda no modo do aparelho: se uma usuária entra num celular marcado
 * como estabelecimento, o disfarce é ligado (e o código, criado) na hora.
 */
export function ModeSync() {
  const { profile } = useAuth();
  const { mode, chooseMode } = useAppMode();
  useEffect(() => {
    if (profile && profile.role !== mode && !profileCheck.pending) void chooseMode(profile.role);
  }, [profile, mode, chooseMode]);
  return null;
}
