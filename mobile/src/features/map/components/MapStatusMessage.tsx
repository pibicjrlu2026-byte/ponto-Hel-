import { Linking, Platform, StyleSheet, Text, View } from "react-native";
import { offlineListNotice } from "@/features/points/domain/pointsCache";
import type { SafePointsState } from "@/features/points/hooks/useSafePoints";
import { showAlert } from "@/shared/ui/appAlert";
import { TextLink } from "@/shared/ui/TextLink";
import { spacing, usePalette } from "@/shared/ui/theme";
import type { UserLocationState } from "../hooks/useUserLocation";

type Props = { location: UserLocationState; points: SafePointsState; onRetryLocation: () => void; onRetryPoints: () => void; now?: () => number };

type Message = { text: string; action?: { label: string; onPress: () => void } };

/** O navegador não deixa o site abrir as configurações: explica onde liberar. */
function openLocationSettings(retry: () => void) {
  if (Platform.OS !== "web") return void Linking.openSettings();
  showAlert("Liberar a localização", "Toque no cadeado ao lado do endereço do site, abra Permissões e permita a Localização. No iPhone: Ajustes > Privacidade > Serviços de Localização > Safari. Depois toque em Tentar de novo.", [
    { text: "Tentar de novo", onPress: retry },
    { text: "Fechar", style: "cancel" },
  ]);
}

function messageFor({ location, points, onRetryLocation, onRetryPoints }: Props): Message | null {
  if (location.status === "denied") {
    return {
      text: "Libere a localização para ver o ponto mais próximo.",
      action: location.canAskAgain
        ? { label: "Tentar de novo", onPress: onRetryLocation }
        : { label: Platform.OS === "web" ? "Como liberar" : "Abrir configurações", onPress: () => openLocationSettings(onRetryLocation) },
    };
  }
  if (location.status === "unavailable") return { text: "Não foi possível obter a localização.", action: { label: "Tentar de novo", onPress: onRetryLocation } };
  if (points.status === "error") {
    return { text: "Não foi possível carregar os pontos de acolhimento.", action: { label: "Tentar de novo", onPress: onRetryPoints } };
  }
  if (location.status === "loading" || points.status === "loading") return { text: "Procurando o ponto mais próximo…" };
  if (points.points.length === 0) return { text: "Ainda não há pontos de acolhimento aprovados na região." };
  return null;
}

/** Sem internet, a lista é a guardada no aparelho: diz de quando ela é (issue #75). */
function offlineFor({ points, onRetryPoints, now = Date.now }: Props): Message | null {
  if (points.status !== "ready" || points.offlineSince === undefined) return null;
  return { text: offlineListNotice(points.offlineSince, now()), action: { label: "Atualizar a lista", onPress: onRetryPoints } };
}

/** O que falta para mostrar o ponto mais próximo (permissão, rede ou nenhum ponto). */
export function MapStatusMessage(props: Props) {
  const palette = usePalette();
  const messages = [offlineFor(props), messageFor(props)].filter((m): m is Message => m !== null);
  if (messages.length === 0) return null;
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      {messages.map((message) => (
        <View key={message.text} style={styles.box}>
          <Text style={[styles.text, { color: palette.text }]}>{message.text}</Text>
          {message.action ? <TextLink label={message.action.label} onPress={message.action.onPress} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.xs },
  text: { fontSize: 16, lineHeight: 22 },
});
