import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { calculatorPalette as c } from "@/shared/ui/theme";
import { SENSITIVE_HINT } from "../domain/lockService";
import { useLockService } from "../hooks/LockServiceContext";
import { Calculator } from "./Calculator";

/**
 * Pede o código do disfarce de novo antes de mostrar contatos e alertas
 * (issue #147). Só no celular da usuária com disfarce; o estabelecimento abre
 * direto. Quem acabou de entrar pela calculadora não digita de novo (issue #180).
 */
export function SensitiveGate({ children }: { children: ReactNode }) {
  const { mode } = useAppMode();
  const lock = useLockService();
  const [state, setState] = useState<"checking" | "locked" | "open">(() => (mode !== "user" || !lock.needsConfirmation() ? "open" : "checking"));

  useEffect(() => {
    if (state !== "checking") return;
    let alive = true;
    void lock.isConfigured(true).then((configured) => alive && setState(configured ? "locked" : "open"));
    return () => {
      alive = false;
    };
  }, [state, lock]);

  if (state === "open") return <>{children}</>;
  if (state === "checking") return <View style={styles.fill} />;
  // Acertar o código já confirma no LockService (janela de 2 min).
  return (
    <View style={styles.fill}>
      <Calculator hint={SENSITIVE_HINT} onUnlock={() => setState("open")} />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: c.background } });
