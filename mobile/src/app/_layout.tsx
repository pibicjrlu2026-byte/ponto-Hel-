import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/features/auth/hooks/AuthProvider";
import { EmergencyButton } from "@/features/emergency/components/EmergencyButton";
import { NotificationRouter } from "@/features/notifications/components/NotificationRouter";
import { registerForPush } from "@/features/notifications/data/push";
import { AppGate } from "@/features/onboarding/components/AppGate";
import { ModeSync } from "@/features/onboarding/components/ModeSync";
import { useIsDark, usePalette } from "@/shared/ui/theme";

/** Token de push renovado a cada login e abertura (muda ao reinstalar ou atualizar). */
const refreshPush = () => void registerForPush();

function useNavigationTheme() {
  const palette = usePalette();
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
      <AppGate setupFooter={<EmergencyButton />}>
        <ThemeProvider value={navTheme}>
          <AuthProvider onSignedIn={refreshPush}>
            <Stack screenOptions={{ headerShown: true, headerTitle: "", headerBackTitle: "Voltar" }}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
            </Stack>
            <NotificationRouter />
            <ModeSync />
          </AuthProvider>
        </ThemeProvider>
      </AppGate>
    </SafeAreaProvider>
  );
}
