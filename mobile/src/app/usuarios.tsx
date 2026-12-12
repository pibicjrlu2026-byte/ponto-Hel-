import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { UsersAdmin } from "@/features/userAdmin/components/UsersAdmin";
import { Body, Screen } from "@/shared/ui/Screen";

export default function UsersScreen() {
  const { admin } = useAuth();
  return <Screen title="Contas e acessos">{admin ? <UsersAdmin /> : <Body>Acesso restrito.</Body>}</Screen>;
}
