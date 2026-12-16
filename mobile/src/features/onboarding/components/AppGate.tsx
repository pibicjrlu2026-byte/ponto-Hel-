import { StatusBar } from "expo-status-bar";
import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Calculator } from "@/features/disguise/components/Calculator";
import { DisguiseSetup } from "@/features/disguise/components/DisguiseSetup";
import { QuickExitButton } from "@/features/disguise/components/QuickExitButton";
import { RestartWithAccount } from "@/features/disguise/components/RestartWithAccount";
import { appAlertStore } from "@/shared/ui/appAlert";
import { isDisguised, modeFromAccount } from "../domain/appMode";
import { AppModeContext } from "../hooks/AppModeContext";
import { useAppGate } from "../hooks/useAppGate";
import { useIdleLock } from "../hooks/useIdleLock";
import { useSignedInRole } from "../hooks/useSignedInRole";

type Props = { children: ReactNode; setupFooter?: ReactNode };

/**
 * Sem conta ou ponto de acolhimento: o app direto. Usuária: calculadora (ou criação do código) antes do app.
 * Depois de criar o código ela volta à calculadora e entra com ele (issue #180).
 * A criação do código só aparece depois que a conta de usuária existe (ModeSync).
 */
export function AppGate({ children, setupFooter }: Props) {
  const { gate, mode, open, chooseMode, lock, restart, codeSaved } = useAppGate();
  const [restarting, setRestarting] = useState(false);
  const ctx = useMemo(() => ({ mode, chooseMode, lockForNewCode: codeSaved }), [mode, chooseMode, codeSaved]);
  const disguisedOpen = gate === "open" && isDisguised(mode);
  const onActivity = useIdleLock(disguisedOpen, lock);
  // Antes de pintar a calculadora: um aviso por cima dela entregaria o app.
  useLayoutEffect(() => appAlertStore.cover(gate === "locked"), [gate]);
  // Estabelecimento logado: nada de código do disfarce.
  const role = useSignedInRole(gate !== "loading" && mode !== "company");
  const follow = modeFromAccount(gate, role, mode);
  useEffect(() => {
    if (follow) void chooseMode(follow);
  }, [follow, chooseMode]);

  return (
    <AppModeContext.Provider value={ctx}>
      <StatusBar style={gate === "locked" || gate === "setup" ? "light" : "auto"} />
      {gate === "setup" && <DisguiseSetup onDone={codeSaved} footer={setupFooter} />}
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
