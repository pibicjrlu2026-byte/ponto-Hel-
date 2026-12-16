import { useRouter } from "expo-router";
import { useCallback, useEffect } from "react";
import { SignUpForm } from "@/features/auth/components/SignUpForm";
import { useAuth } from "@/features/auth/hooks/AuthProvider";

/**
 * Criar conta, em tela própria (issue #183). Só vai para o início quando o
 * cadastro termina: se o servidor recusar algo (um código vencido, por
 * exemplo), o login já existe, mas a pessoa continua aqui para corrigir.
 */
export default function CriarContaScreen() {
  const router = useRouter();
  const { verified } = useAuth();
  const home = useCallback(() => router.dismissTo("/"), [router]);
  useEffect(() => {
    if (verified) home();
  }, [verified, home]);
  return <SignUpForm onDone={home} />;
}
