import { StatusBar } from "expo-status-bar";
import { useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Calculator } from "@/features/disguise/components/Calculator";
import { DisguiseSetup } from "@/features/disguise/components/DisguiseSetup";
import { QuickExitButton } from "@/features/disguise/components/QuickExitButton";
import { RestartWithAccount } from "@/features/disguise/components/RestartWithAccount";
import { useScreenCaptureGuard } from "@/features/disguise/hooks/useScreenCaptureGuard";
import { isDisguised } from "../domain/appMode";
import { AppModeContext } from "../hooks/AppModeContext";
import { useAppGate } from "../hooks/useAppGate";
import { useIdleLock } from "../hooks/useIdleLock";
import { FirstAccessTour } from "./FirstAccessTour";

type Props = { children: ReactNode; setupFooter?: ReactNode };

/**
 * Primeiro acesso: tour. Usuária: calculadora (ou criação do código) antes do app.
 * Estabelecimento: o app direto, sem disfarce.
 */
export function AppGate({ children, setupFooter }: Props) {
  const { gate, mode, open, chooseMode, resetMode, lock, restart } = useAppGate();
  const [restarting, setRestarting] = useState(false);
  const ctx = useMemo(() => ({ mode, chooseMode, resetMode }), [mode, chooseMode, resetMode]);
  const disguisedOpen = gate === "open" && isDisguised(mode);
  const onActivity = useIdleLock(disguisedOpen, lock);
  // Telas reais, criação do código e recomeço não aparecem em print nem nos recentes (issue #140).
  useScreenCaptureGuard(isDisguised(mode) && (gate === "open" || gate === "setup" || restarting));

  return (
    <AppModeContext.Provider value={ctx}>
      <StatusBar style={gate === "locked" || gate === "setup" ? "light" : "auto"} />
      {gate === "tour" && <FirstAccessTour onFinish={(m) => void chooseMode(m)} />}
      {gate === "setup" && <DisguiseSetup onDone={open} footer={setupFooter} />}
      {gate === "locked" && !restarting && <Calculator onUnlock={open} onForgot={() => setRestarting(true)} />}
      {gate === "locked" && restarting && (
        <RestartWithAccount
          onCancel={() => setRestarting(false)}
          onRestart={() => {
            setRestarting(false);
            restart();
          }}
        />
      )}
      {gate === "open" && (
        <View
          style={styles.flex}
          onStartShouldSetResponderCapture={() => {
            onActivity();
            return false;
          }}
        >
          {children}
          {disguisedOpen ? <QuickExitButton onPress={lock} /> : null}
        </View>
      )}
    </AppModeContext.Provider>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
