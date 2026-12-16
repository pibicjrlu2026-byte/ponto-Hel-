import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AccountRepository } from "../data/AccountRepository";
import { firebaseAccountRepository } from "../data/firebaseAccountRepository";
import { secureProfileCache, type ProfileCache } from "../data/profileCache";
import type { AuthUser, Profile } from "../domain/types";

type AuthState = {
  user: AuthUser | null;
  profile: Profile | null;
  /** O perfil está sendo buscado no servidor (pode já haver um guardado no aparelho). */
  profileLoading: boolean;
  /** Já houve uma busca do perfil para este login (com ou sem resultado). */
  profileChecked: boolean;
  /** Perfil atual ou, se ainda estiver carregando, o que chegar (issue #156). */
  ensureProfile: () => Promise<Profile | null>;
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
  profileCache?: ProfileCache;
  /** Chamado depois do login com perfil, por exemplo para registrar o push. */
  onSignedIn?: (profile: Profile) => void;
};

/**
 * Sessão e perfil. Ao voltar do disfarce o provedor remonta: o login já está
 * na memória e o perfil vem do cache do aparelho, então o botão de alerta não
 * some enquanto o perfil é buscado de novo (issue #156).
 */
export function AuthProvider({ children, account = firebaseAccountRepository, profileCache = secureProfileCache, onSignedIn }: Props) {
  const [user, setUser] = useState<AuthUser | null>(() => (account.available ? account.currentUser() : null));
  const [profile, setProfile] = useState<Profile | null>(() => (user ? profileCache.peek(user.uid) : null));
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileChecked, setProfileChecked] = useState(false);
  const [admin, setAdmin] = useState(false);
  const pending = useRef<Promise<Profile | null> | null>(null);
  /** Só a busca mais recente vale: uma resposta atrasada não pode trazer de volta a conta anterior. */
  const turn = useRef(0);
  const profileRef = useRef(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const hydrate = useCallback(
    async (u: AuthUser | null) => {
      const mine = ++turn.current;
      const stale = () => mine !== turn.current;
      setUser(u);
      setProfileChecked(false);
      if (!u) {
        setProfile(null);
        setAdmin(false);
        setProfileLoading(false);
        await profileCache.clear();
        return;
      }
      const cached = profileCache.peek(u.uid) ?? (await profileCache.load(u.uid));
      if (stale()) return;
      if (cached) setProfile(cached);
      setProfileLoading(true);
      const load = (async (): Promise<Profile | null> => {
        try {
          const p = await account.loadProfile(u.uid);
          if (stale()) return p;
          if (p) await profileCache.save(u.uid, p);
          else await profileCache.clear();
          return p;
        } catch {
          // Sem rede: fica com o perfil guardado no aparelho.
          return cached;
        }
      })();
      pending.current = load;
      const [p, a] = await Promise.all([load, account.isAdmin(u.uid).catch(() => null)]);
      if (stale()) return;
      if (pending.current === load) pending.current = null;
      setProfile(p);
      setAdmin(a ?? profileCache.wasAdmin(u.uid));
      if (a !== null) await profileCache.saveAdmin(u.uid, a);
      if (stale()) return;
      setProfileLoading(false);
      setProfileChecked(true);
      if (p) onSignedIn?.(p);
    },
    [account, profileCache, onSignedIn],
  );

  useEffect(() => {
    if (!account.available) return;
    return account.onUserChanged((u) => void hydrate(u));
  }, [account, hydrate]);

  const reload = useCallback(() => hydrate(account.available ? account.currentUser() : null), [account, hydrate]);
  const ensureProfile = useCallback(async () => profileRef.current ?? (pending.current ? await pending.current : null), []);

  const value = useMemo(
    () => ({ user, profile, profileLoading, profileChecked, ensureProfile, admin, verified: Boolean(user && profile), reload, account }),
    [user, profile, profileLoading, profileChecked, ensureProfile, admin, reload, account],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fora do AuthProvider");
  return ctx;
}
