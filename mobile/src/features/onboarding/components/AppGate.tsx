import { StatusBar } from "expo-status-bar";
import { useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Calculator } from "@/features/disguise/components/Calculator";
import { DisguiseSetup } from "@/features/disguise/components/DisguiseSetup";
import { QuickExitButton } from "@/features/disguise/components/QuickExitButton";
import { RestartWithAccount } from "@/features/disguise/components/RestartWithAccount";
import { FIRST_UNLOCK_HINT } from "@/features/disguise/domain/lockService";
import { isDisguised } from "../domain/appMode";
import { AppModeContext } from "../hooks/AppModeContext";
import { useAppGate } from "../hooks/useAppGate";
import { useIdleLock } from "../hooks/useIdleLock";
import { FirstAccessTour } from "./FirstAccessTour";

type Props = { children: ReactNode; setupFooter?: ReactNode };

/**
 * Primeiro acesso: tour. Usuária: calculadora (ou criação do código) antes do app.
 * Depois de criar o código ela volta à calculadora e entra com ele (issue #180).
 * Estabelecimento: o app direto, sem disfarce.
 */
export function AppGate({ children, setupFooter }: Props) {
  const { gate, mode, firstUnlock, open, chooseMode, resetMode, lock, restart, codeSaved } = useAppGate();
  const [restarting, setRestarting] = useState(false);
  const ctx = useMemo(() => ({ mode, chooseMode, resetMode, lockForNewCode: codeSaved }), [mode, chooseMode, resetMode, codeSaved]);
  const disguisedOpen = gate === "open" && isDisguised(mode);
  const onActivity = useIdleLock(disguisedOpen, lock);

  return (
    <AppModeContext.Provider value={ctx}>
      <StatusBar style={gate === "locked" || gate === "setup" ? "light" : "auto"} />
      {gate === "tour" && <FirstAccessTour onFinish={(m) => void chooseMode(m)} />}
      {gate === "setup" && <DisguiseSetup onDone={codeSaved} footer={setupFooter} />}
      {gate === "locked" && !restarting && <Calculator onUnlock={open} onForgot={() => setRestarting(true)} hint={firstUnlock ? FIRST_UNLOCK_HINT : undefined} />}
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
