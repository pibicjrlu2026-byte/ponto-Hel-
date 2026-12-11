import { useEffect, useState } from "react";
import type { AccountRepository } from "@/features/auth/data/AccountRepository";
import { firebaseAccountRepository } from "@/features/auth/data/firebaseAccountRepository";
import { secureProfileCache, type ProfileCache } from "@/features/auth/data/profileCache";
import type { AppMode } from "../domain/appMode";

/**
 * Tipo da conta já logada no aparelho, antes do tour e do disfarce (a sessão
 * fica guardada). Só escuta enquanto `enabled`; sem login ou sem rede: null.
 */
export function useSignedInRole(enabled: boolean, account: AccountRepository = firebaseAccountRepository, cache: ProfileCache = secureProfileCache): AppMode | null {
  const [role, setRole] = useState<AppMode | null>(null);
  useEffect(() => {
    if (!enabled || !account.available) return;
    let alive = true;
    const off = account.onUserChanged((u) => {
      if (!u) return setRole(null);
      void (async () => {
        const profile = cache.peek(u.uid) ?? (await cache.load(u.uid).catch(() => null)) ?? (await account.loadProfile(u.uid).catch(() => null));
        if (alive) setRole(profile?.role ?? null);
      })();
    });
    return () => {
      alive = false;
      off();
    };
  }, [enabled, account, cache]);
  return role;
}
