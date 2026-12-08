import { useRouter } from "expo-router";
import { Linking, StyleSheet, Text, View } from "react-native";
import { formatDistance } from "@/domain/geo";
import type { SafePoint } from "@/data/points";
import { usePalette } from "@/ui/theme";
import { useAuth } from "@/ui/providers/AuthProvider";
import { ActionButton } from "./ActionButton";

type Props = { point: SafePoint; distance: number; onGuide: () => void };

export function NearestPointCard({ point, distance, onGuide }: Props) {
  const palette = usePalette();
  const router = useRouter();
  const { profile } = useAuth();

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Text style={[styles.overline, { color: palette.muted }]}>Ponto mais próximo · {formatDistance(distance)}</Text>
      <Text style={[styles.title, { color: palette.text }]}>{point.name}</Text>
      {point.address ? <Text style={[styles.body, { color: palette.muted }]}>{point.address}</Text> : null}
      {point.hours ? <Text style={[styles.body, { color: palette.muted }]}>Horário: {point.hours}</Text> : null}
      {point.phone ? (
        <ActionButton
          label={`Ligar para o ponto: ${point.phone}`}
          background={palette.surface}
          color={palette.text}
          onPress={() => void Linking.openURL(`tel:${point.phone!.replace(/[^\d+]/g, "")}`).catch(() => undefined)}
        />
      ) : null}
      <ActionButton
        label="Me leve até lá"
        background={palette.primary}
        color={palette.onPrimary}
        accessibilityHint="Mostra a rota a pé no mapa e guia até o ponto"
        onPress={onGuide}
      />
      {profile?.role === "user" ? (
        <ActionButton
          label="Avaliar este ponto"
          background={palette.surface}
          color={palette.text}
          onPress={() => router.push({ pathname: "/avaliar", params: { ponto: point.id, nome: point.name } })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, padding: 16, gap: 8 },
  overline: { fontSize: 14 },
  title: { fontSize: 20, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22 },
});
