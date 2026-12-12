import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PendingHelpSync } from "@/features/alerts/components/PendingHelpSync";
import { AuthProvider } from "@/features/auth/hooks/AuthProvider";
import { EmergencyButton } from "@/features/emergency/components/EmergencyButton";
import { NotificationRouter } from "@/features/notifications/components/NotificationRouter";
import { registerForPush } from "@/features/notifications/data/push";
import { UpdateNotice } from "@/features/updates/components/UpdateNotice";
import { AppGate } from "@/features/onboarding/components/AppGate";
import { AccountTour } from "@/features/onboarding/components/AccountTour";
import { ModeSync } from "@/features/onboarding/components/ModeSync";
import { installGlobalErrorReporting } from "@/shared/observability/errorReporter";
import { ScreenTracker } from "@/shared/observability/ScreenTracker";
import { useIsDark, usePalette } from "@/shared/ui/theme";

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

export default function RootLayout() {
  const navTheme = useNavigationTheme();
  return (
    <SafeAreaProvider>
      {/* Fora do disfarce: o alerta guardado sai mesmo com a calculadora na tela (issue #75). */}
      <PendingHelpSync />
      <AppGate setupFooter={<EmergencyButton />}>
        <ThemeProvider value={navTheme}>
          <AuthProvider onSignedIn={refreshPush}>
            <Stack screenOptions={{ headerShown: true, headerTitle: "", headerBackTitle: "Voltar" }}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
            </Stack>
            <NotificationRouter />
            <ModeSync />
            <AccountTour />
            <ScreenTracker />
            <UpdateNotice />
          </AuthProvider>
        </ThemeProvider>
      </AppGate>
    </SafeAreaProvider>
  );
}
