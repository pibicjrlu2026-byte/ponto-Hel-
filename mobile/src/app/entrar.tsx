import { useRouter } from "expo-router";
import { useEffect } from "react";
import { SignInForm } from "@/features/auth/components/SignInForm";
import { useAuth } from "@/features/auth/hooks/AuthProvider";

const PROFILE_WAIT_MS = 5000;

/**
 * Entrar. Depois do login vai direto para o início, sem tela intermediária (issue #151):
 * o estabelecimento cai no início do ponto e a usuária no mapa (ou na criação do
 * código do disfarce, que o ModeSync abre quando o celular ainda não tem um).
 */
export default function EntrarScreen() {
  const router = useRouter();
  const { user, verified } = useAuth();
  useEffect(() => {
    if (!user) return;
    // Espera o perfil para o início já abrir certo (mapa ou ponto); sem perfil, segue mesmo assim.
    if (verified) return router.dismissTo("/");
    const timer = setTimeout(() => router.dismissTo("/"), PROFILE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [user, verified, router]);
  return <SignInForm />;
}
