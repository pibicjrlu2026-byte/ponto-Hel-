import { Redirect } from "expo-router";

/** Endereços antigos (/conta/perfil, /conta/seguranca…): tudo virou uma tela só. */
export default function OldAccountSection() {
  return <Redirect href="/conta" />;
}
