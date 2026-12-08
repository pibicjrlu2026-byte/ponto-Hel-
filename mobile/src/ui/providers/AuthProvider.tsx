import { onAuthStateChanged, type User } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { isAdmin as fetchIsAdmin, currentUser, loadProfile, type Profile } from "@/data/account";
import { firebaseConfigured, getFirebase } from "@/data/firebase";
import { registerForPush } from "@/services/push";

type AuthState = {
  ready: boolean;
  user: User | null;
  profile: Profile | null;
  admin: boolean;
  verified: boolean;
  reload: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!firebaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [admin, setAdmin] = useState(false);

  const hydrate = useCallback(async (u: User | null) => {
    setUser(u);
    if (!u) {
      setProfile(null);
      setAdmin(false);
      return;
    }
    const [p, a] = await Promise.all([loadProfile(u.uid).catch(() => null), fetchIsAdmin(u.uid)]);
    setProfile(p);
    setAdmin(a);
    // Token de push renovado a cada login/abertura (muda ao reinstalar ou atualizar).
    if (p) void registerForPush();
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) return;
    return onAuthStateChanged(getFirebase().auth, (u) => {
      void hydrate(u).finally(() => setReady(true));
    });
  }, [hydrate]);

  const reload = useCallback(async () => {
    await hydrate(currentUser());
  }, [hydrate]);

  return (
    <AuthContext.Provider value={{ ready, user, profile, admin, verified: Boolean(user && profile), reload }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fora do AuthProvider");
  return ctx;
}
