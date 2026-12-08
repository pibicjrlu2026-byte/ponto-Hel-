import { Linking, StyleSheet, Text, View } from "react-native";
import type { SafePointsState } from "@/features/points/hooks/useSafePoints";
import { ActionButton } from "@/shared/ui/ActionButton";
import { spacing, usePalette } from "@/shared/ui/theme";
import type { UserLocationState } from "../hooks/useUserLocation";

type Props = { location: UserLocationState; points: SafePointsState; onRetryLocation: () => void; onRetryPoints: () => void };

type Message = { text: string; action?: { label: string; onPress: () => void } };

function messageFor({ location, points, onRetryLocation, onRetryPoints }: Props): Message | null {
  if (location.status === "denied") {
    return {
      text: "Sem acesso à localização. Libere nas configurações para ver o ponto mais próximo.",
      action: location.canAskAgain
        ? { label: "Tentar de novo", onPress: onRetryLocation }
        : { label: "Abrir configurações", onPress: () => void Linking.openSettings() },
    };
  }
  if (location.status === "unavailable") return { text: "Não foi possível obter a localização." };
  if (points.status === "error") {
    return { text: "Não foi possível carregar os pontos de acolhimento.", action: { label: "Tentar de novo", onPress: onRetryPoints } };
  }
  if (location.status === "loading" || points.status === "loading") return { text: "Procurando o ponto mais próximo…" };
  if (points.points.length === 0) return { text: "Ainda não há pontos de acolhimento aprovados na região." };
  return null;
}

/** O que falta para mostrar o ponto mais próximo (permissão, rede ou nenhum ponto). */
export function MapStatusMessage(props: Props) {
  const palette = usePalette();
  const message = messageFor(props);
  if (!message) return null;
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <Text style={[styles.text, { color: palette.text }]}>{message.text}</Text>
      {message.action ? <ActionButton label={message.action.label} onPress={message.action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  text: { fontSize: 16, lineHeight: 22 },
});
