import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { Pressable, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionSync } from "@/features/account/components/SessionSync";
import { PendingHelpSync } from "@/features/alerts/components/PendingHelpSync";
import { AuthProvider } from "@/features/auth/hooks/AuthProvider";
import { EmergencyButton } from "@/features/emergency/components/EmergencyButton";
import { NotificationRouter } from "@/features/notifications/components/NotificationRouter";
import { registerForPush } from "@/features/notifications/data/push";
import { UpdateNotice } from "@/features/updates/components/UpdateNotice";
import { AppGate } from "@/features/onboarding/components/AppGate";
import { AccountTour } from "@/features/onboarding/components/AccountTour";
import { ModeSync } from "@/features/onboarding/components/ModeSync";
import { StorageNotice } from "@/features/privacy/components/StorageNotice";
import { useReduceMotion } from "@/shared/hooks/useReduceMotion";
import { AppAlertHost } from "@/shared/ui/AppAlertHost";
import { ThemeFade } from "@/shared/ui/ThemeFade";
import { ToastHost } from "@/shared/ui/ToastHost";
import { installGlobalErrorReporting } from "@/shared/observability/errorReporter";
import { ScreenTracker } from "@/shared/observability/ScreenTracker";
import { MIN_TOUCH, useIsDark, usePalette } from "@/shared/ui/theme";

installGlobalErrorReporting();

/** Token de push renovado a cada login e abertura (muda ao reinstalar ou atualizar). */
const refreshPush = (profile: { role: string }) => void registerForPush(profile);

function useNavigationTheme() {
  const palette = usePalette();
  // Fundo da janela com a cor do tema: nada de cinza ou preto atrás das telas e do mapa carregando (issue #155).
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(palette.background).catch(() => undefined);
  }, [palette.background]);
  const base = useIsDark() ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: { ...base.colors, primary: palette.primary, background: palette.background, card: palette.background, text: palette.text, border: palette.border },
  };
}

/** Quem abre ou recarrega uma tela pelo endereço não tem para onde voltar: o botão leva ao início. Com histórico, volta de verdade (sem abrir outra cópia do início). */
function HomeBack() {
  const router = useRouter();
  const palette = usePalette();
  return (
    <Pressable testID="voltar-inicio" accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={styles.back}>
      <ArrowLeft size={24} color={palette.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({ back: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center" } });

export default function RootLayout() {
  const navTheme = useNavigationTheme();
  const reduceMotion = useReduceMotion();
  return (
    <SafeAreaProvider>
      {/* Fora do disfarce: o alerta guardado sai mesmo com a calculadora na tela (issue #75). */}
      <PendingHelpSync />
      <AppGate setupFooter={<EmergencyButton />}>
        <ThemeProvider value={navTheme}>
          <AuthProvider onSignedIn={refreshPush}>
            <Stack screenOptions={({ navigation }) => ({
                headerShown: true,
                headerTitle: "",
                headerBackTitle: "Voltar",
                animation: reduceMotion ? "none" : "slide_from_right",
                ...(navigation.canGoBack() ? {} : { headerLeft: () => <HomeBack /> }),
              })}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
            </Stack>
            <NotificationRouter />
            <ModeSync />
            <SessionSync />
            <AccountTour />
            <ScreenTracker />
            <UpdateNotice />
            <ToastHost />
          </AuthProvider>
        </ThemeProvider>
      </AppGate>
      <StorageNotice />
      <AppAlertHost />
      <ThemeFade />
    </SafeAreaProvider>
  );
}
