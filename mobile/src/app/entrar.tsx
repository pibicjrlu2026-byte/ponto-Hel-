import { useRouter } from "expo-router";
import { SignInForm } from "@/features/auth/components/SignInForm";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Screen } from "@/shared/ui/Screen";

export default function EntrarScreen() {
  const router = useRouter();
  const { user } = useAuth();
  if (!user) return <SignInForm />;
  return (
    <Screen title="Tudo certo">
      <Body>Você entrou na sua conta.</Body>
      <ActionButton label="Voltar ao mapa" variant="primary" onPress={() => router.replace("/")} />
    </Screen>
  );
}
