import { useRouter } from "expo-router";
import { useEffect } from "react";
import { SignInForm } from "@/features/auth/components/SignInForm";
import { useAuth } from "@/features/auth/hooks/AuthProvider";

/**
 * Entrar. Aguarda a leitura do perfil após a autenticação e então abre o início
 * correspondente; perfis sem cadastro seguem para a tela de erro do início.
 */
export default function EntrarScreen() {
  const router = useRouter();
  const { user, profileChecked } = useAuth();
  useEffect(() => {
    if (user && profileChecked) router.dismissTo("/");
  }, [user, profileChecked, router]);
  return <SignInForm />;
}
