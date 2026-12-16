import { AccessGate } from "@/features/auth/components/AccessGate";
import { AccountAccess } from "@/features/account/components/AccountDataScreen";
import { EmailVerificationGate } from "@/features/auth/components/EmailVerificationGate";
import { PartnerPointForm } from "@/features/partner/components/PartnerPointForm";

/** Tudo do ponto num lugar só: cadastro (depois de confirmar o e-mail, issue #181), senha, e-mail e encerramento. */
export default function EstabelecimentoScreen() {
  return (
    <AccessGate title="Dados do ponto" role="company">
      <EmailVerificationGate footer={<AccountAccess />}>
        <PartnerPointForm footer={<AccountAccess />} />
      </EmailVerificationGate>
    </AccessGate>
  );
}
