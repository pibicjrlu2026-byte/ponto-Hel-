import { useLocalSearchParams, useRouter } from "expo-router";
import { ReviewForm } from "@/features/reviews/components/ReviewForm";
import { Screen } from "@/shared/ui/Screen";

/** Avaliação de um ponto de acolhimento (issue #5). */
export default function AvaliarScreen() {
  const router = useRouter();
  const { ponto, nome } = useLocalSearchParams<{ ponto: string; nome?: string }>();
  return (
    <Screen title={nome ? `Avaliar ${nome}` : "Avaliar ponto"}>
      <ReviewForm pointId={ponto} onFinish={() => router.back()} />
    </Screen>
  );
}
