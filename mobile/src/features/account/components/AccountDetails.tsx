import { useEffect, useState } from "react";
import type { AccountRepository } from "@/features/auth/data/AccountRepository";
import type { Profile } from "@/features/auth/domain/types";
import type { ResearcherStatus } from "@/features/fieldwork/data/fieldworkRepository";
import { Body } from "@/shared/ui/Screen";
import { SkeletonLine } from "@/shared/ui/LoadingState";
import { MenuDisclosure, MenuSection } from "./MenuRow";
import { recoveryStatusText } from "../domain/recoveryEmail";

type Props = {
  profile: Profile;
  admin: boolean;
  research: ResearcherStatus | "loading";
  account: Pick<AccountRepository, "recoveryEmail">;
};

type RecoveryEmailState =
  | { status: "loading" }
  | { status: "loaded"; email: string | null }
  | { status: "error" };

function RecoveryEmailSummary({ account }: { account: Props["account"] }) {
  const [state, setState] = useState<RecoveryEmailState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    void account.recoveryEmail().then(
      (email) => active && setState({ status: "loaded", email }),
      () => active && setState({ status: "error" }),
    );
    return () => {
      active = false;
    };
  }, [account]);

  if (state.status === "loading") return <SkeletonLine testID="recovery-email-skeleton" width="82%" />;
  if (state.status === "error") return <Body muted>Não foi possível carregar o e-mail de recuperação.</Body>;
  return <Body>{recoveryStatusText(state.email)}</Body>;
}

function accessSummary(profile: Profile, admin: boolean, research: Props["research"]): string | null {
  if (admin) return "Acesso administrativo: ativo";
  if (profile.role !== "user") return null;
  if (research === "researcher") return "Acesso de pesquisadora: ativo";
  if (research === "requested") return "Pedido de acesso de pesquisadora: em análise";
  return null;
}

export function AccountDetails({ profile, admin, research, account }: Props) {
  const access = accessSummary(profile, admin, research);
  return (
    <MenuSection title="Dados da conta">
      <MenuDisclosure icon="users" label="Ver dados da conta" testID="account-details">
        <Body>Nome: {profile.name}</Body>
        <Body>Tipo de conta: {profile.role === "company" ? "Estabelecimento" : "Usuária"}</Body>
        {profile.role === "company" ? <Body>E-mail do estabelecimento: {profile.emailVerified ? "confirmado" : "pendente"}</Body> : null}
        {access ? <Body>{access}</Body> : null}
        <RecoveryEmailSummary account={account} />
      </MenuDisclosure>
    </MenuSection>
  );
}
