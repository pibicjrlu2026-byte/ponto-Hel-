import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ActionButton } from "@/ui/components/ActionButton";
import { Body, ErrorText, Field, Screen } from "@/ui/components/Screen";
import { useGuardedAction } from "@/ui/hooks/useGuardedAction";
import { loadMyReview, saveReview } from "@/data/reviews";
import { usePalette } from "@/ui/theme";
import { useAuth } from "@/ui/providers/AuthProvider";

/** Avaliação de um ponto de acolhimento (issue #5). Não é pública. */
export default function AvaliarScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user } = useAuth();
  const { ponto, nome } = useLocalSearchParams<{ ponto: string; nome?: string }>();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!user || !ponto) return;
    void loadMyReview(ponto, user.uid)
      .then((r) => {
        if (r) {
          setRating(r.rating);
          setComment(r.comment);
        }
      })
      .catch(() => undefined);
  }, [user, ponto]);

  const save = useGuardedAction(async () => {
    if (!user || !ponto) return;
    if (rating < 1) return setError("Escolha uma nota de 1 a 5.");
    setError(null);
    try {
      await saveReview(ponto, user.uid, rating, comment);
      setSaved(true);
    } catch {
      setError("Não foi possível salvar a avaliação.");
    }
  });

  if (!user) return <Screen title="Avaliar"><Body>Entre na sua conta para avaliar.</Body></Screen>;

  return (
    <Screen title={nome ? `Avaliar ${nome}` : "Avaliar ponto"}>
      <Body muted>Sua avaliação ajuda a equipe a acompanhar os pontos. Ela não aparece para outras pessoas.</Body>
      <View style={styles.row}>
        {[1, 2, 3, 4, 5].map((n) => (
          <View key={n} style={styles.flex}>
            <ActionButton
              label={String(n)}
              background={rating >= n ? palette.primary : palette.surface}
              color={rating >= n ? palette.onPrimary : palette.text}
              accessibilityLabel={`Nota ${n} de 5`}
              accessibilityState={{ selected: rating === n }}
              onPress={() => setRating(n)}
            />
          </View>
        ))}
      </View>
      <Field label="Comentário (opcional)" value={comment} onChangeText={setComment} multiline maxLength={500} />
      <ErrorText>{error}</ErrorText>
      {saved ? <Body>Avaliação salva. Obrigada!</Body> : null}
      <ActionButton label="Salvar avaliação" busy={save.isRunning} busyLabel="Salvando…" background={palette.primary} color={palette.onPrimary} onPress={() => void save.trigger()} />
      {saved ? <ActionButton label="Voltar ao mapa" background={palette.surface} color={palette.text} onPress={() => router.back()} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", gap: 8 }, flex: { flex: 1 } });
