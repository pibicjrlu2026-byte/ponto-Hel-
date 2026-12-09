import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { calculatorPalette as c } from "@/shared/ui/theme";
import { secureDisguiseCodeStore, type DisguiseCodeStore } from "../data/disguiseCodeStore";
import { sensitiveAccess, type SensitiveAccess } from "../domain/sensitiveAccess";
import { Calculator } from "./Calculator";

type Props = { children: ReactNode; store?: DisguiseCodeStore; access?: SensitiveAccess };

/**
 * Pede o código do disfarce de novo antes de mostrar contatos e alertas
 * (issue #147). Só no celular da usuária com disfarce; o estabelecimento abre direto.
 */
export function SensitiveGate({ children, store = secureDisguiseCodeStore, access = sensitiveAccess }: Props) {
  const { mode } = useAppMode();
  const [state, setState] = useState<"checking" | "locked" | "open">(() => (mode !== "user" || !access.needsCode() ? "open" : "checking"));

  useEffect(() => {
    if (state !== "checking") return;
    let alive = true;
    void store
      .isConfigured()
      .catch(() => true)
      .then((configured) => alive && setState(configured ? "locked" : "open"));
    return () => {
      alive = false;
    };
  }, [state, store]);

  if (state === "open") return <>{children}</>;
  if (state === "checking") return <View style={styles.fill} />;
  return (
    <View style={styles.fill}>
      <Text style={styles.hint}>Digite o código e = para abrir.</Text>
      <Calculator
        onUnlock={() => {
          access.confirm();
          setState("open");
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: c.background },
  hint: { color: c.text, fontSize: 16, textAlign: "center", paddingTop: 24, paddingHorizontal: 24 },
});
