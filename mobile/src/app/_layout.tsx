import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Calculator } from "@/ui/components/Calculator";
import { DisguiseSetup } from "@/ui/components/DisguiseSetup";
import { isDisguiseConfigured } from "@/data/disguise";
import { useIsDark, usePalette } from "@/ui/theme";
import { AuthProvider } from "@/ui/providers/AuthProvider";

type Gate = "loading" | "setup" | "locked" | "open";

/**
 * O app sempre abre disfarçado e volta ao disfarce ao ir para segundo plano.
 * O estado vem do armazenamento seguro, então sobrevive a reinícios (issue #9).
 */
export default function RootLayout() {
  const [gate, setGate] = useState<Gate>("loading");
  const isDark = useIsDark();
  const palette = usePalette();
  // Cabeçalhos e fundo das telas seguem o tema do celular (antes ficavam brancos no modo escuro).
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: palette.primary, background: palette.background, card: palette.background, text: palette.text, border: palette.border },
  };

  useEffect(() => {
    void isDisguiseConfigured().then((ok) => setGate(ok ? "locked" : "setup"));
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") setGate((g) => (g === "open" ? "locked" : g));
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style={gate === "locked" ? "light" : "auto"} />
      {gate === "setup" && <DisguiseSetup onDone={() => setGate("open")} />}
      {gate === "locked" && <Calculator onUnlock={() => setGate("open")} />}
      {gate === "open" && (
        <ThemeProvider value={navTheme}>
          <AuthProvider>
            <Stack screenOptions={{ headerShown: true, headerTitle: "", headerBackTitle: "Voltar" }}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
            </Stack>
          </AuthProvider>
        </ThemeProvider>
      )}
    </SafeAreaProvider>
  );
}
