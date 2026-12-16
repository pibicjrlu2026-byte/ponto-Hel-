import { Redirect } from "expo-router";

/** Endereço antigo: o cadastro de ponto agora é um só. */
export default function OldRegistration() {
  return <Redirect href="/pontos/novo" />;
}
