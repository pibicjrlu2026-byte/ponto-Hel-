import { EmailVerificationGate } from "@/features/auth/components/EmailVerificationGate";
import { PartnerPointForm } from "@/features/partner/components/PartnerPointForm";

/** Cadastro do ponto: só depois de confirmar o e-mail (issue #181). */
export default function EstabelecimentoScreen() {
  return (
    <EmailVerificationGate>
      <PartnerPointForm />
    </EmailVerificationGate>
  );
}
