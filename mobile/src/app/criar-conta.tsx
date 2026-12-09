import { useRouter } from "expo-router";
import { useEffect } from "react";
import { SignUpForm } from "@/features/auth/components/SignUpForm";
import { useAuth } from "@/features/auth/hooks/AuthProvider";

const PROFILE_WAIT_MS = 5000;

/**
 * Criar conta, em tela própria (issue #183). Depois do cadastro vai para o
 * início, como em Entrar: o estabelecimento cai em "Confirme seu e-mail".
 */
export default function CriarContaScreen() {
  const router = useRouter();
  const { user, verified } = useAuth();
  useEffect(() => {
    if (!user) return;
    // Espera o perfil para o início já abrir certo (mapa ou ponto); sem perfil, segue mesmo assim.
    if (verified) return router.dismissTo("/");
    const timer = setTimeout(() => router.dismissTo("/"), PROFILE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [user, verified, router]);
  return <SignUpForm />;
}
