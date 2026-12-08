import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AccountRepository } from "../data/AccountRepository";
import { firebaseAccountRepository } from "../data/firebaseAccountRepository";
import type { AuthUser, Profile } from "../domain/types";

type AuthState = {
  user: AuthUser | null;
  profile: Profile | null;
  admin: boolean;
  /** Logada e com perfil carregado. */
  verified: boolean;
  reload: () => Promise<void>;
  account: AccountRepository;
};

const AuthContext = createContext<AuthState | null>(null);

type Props = {
  children: ReactNode;
  account?: AccountRepository;
  /** Chamado depois do login com perfil, por exemplo para registrar o push. */
  onSignedIn?: () => void;
};

export function AuthProvider({ children, account = firebaseAccountRepository, onSignedIn }: Props) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [admin, setAdmin] = useState(false);

  const hydrate = useCallback(
    async (u: AuthUser | null) => {
      setUser(u);
      if (!u) {
        setProfile(null);
        setAdmin(false);
        return;
      }
      const [p, a] = await Promise.all([account.loadProfile(u.uid).catch(() => null), account.isAdmin(u.uid)]);
      setProfile(p);
      setAdmin(a);
      if (p) onSignedIn?.();
    },
    [account, onSignedIn],
  );

  useEffect(() => {
    if (!account.available) return;
    return account.onUserChanged((u) => void hydrate(u));
  }, [account, hydrate]);

  const reload = useCallback(() => hydrate(account.available ? account.currentUser() : null), [account, hydrate]);

  const value = useMemo(
    () => ({ user, profile, admin, verified: Boolean(user && profile), reload, account }),
    [user, profile, admin, reload, account],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fora do AuthProvider");
  return ctx;
}
