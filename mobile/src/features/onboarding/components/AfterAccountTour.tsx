import { useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { accountTourDoneStore, tipsCanOpen } from "../domain/tourTurn";

/** Segura as dicas até o tour de boas-vindas da conta (AccountTour) terminar ou não ser preciso. */
export function AfterAccountTour({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const doneFor = useSyncExternalStore(accountTourDoneStore.subscribe, accountTourDoneStore.get, accountTourDoneStore.get);
  return tipsCanOpen(user?.uid ?? null, doneFor) ? children : null;
}
