import { router } from "expo-router";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Screen } from "@/shared/ui/Screen";

/** Link ou notificação que aponta para uma tela que não existe (mais). */
export default function NotFoundScreen() {
  return (
    <Screen title="Tela não encontrada">
      <Body muted>Este link não leva a nenhuma tela do app.</Body>
      <ActionButton testID="not-found-home" label="Voltar ao início" variant="primary" onPress={() => router.replace("/")} />
    </Screen>
  );
}
