import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Calculator } from "@/components/Calculator";
import { DisguiseSetup } from "@/components/DisguiseSetup";
import { isDisguiseConfigured } from "@/lib/disguise";
import { AuthProvider } from "@/providers/AuthProvider";

type Gate = "loading" | "setup" | "locked" | "open";

/**
 * O app sempre abre disfarçado e volta ao disfarce ao ir para segundo plano.
 * O estado vem do armazenamento seguro, então sobrevive a reinícios (issue #9).
 */
export default function RootLayout() {
  const [gate, setGate] = useState<Gate>("loading");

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
        <AuthProvider>
          <Stack screenOptions={{ headerShown: true, headerTitle: "", headerBackTitle: "Voltar" }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
          </Stack>
        </AuthProvider>
      )}
    </SafeAreaProvider>
  );
}
