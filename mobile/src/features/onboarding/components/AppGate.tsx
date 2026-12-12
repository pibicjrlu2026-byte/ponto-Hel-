import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Calculator } from "@/features/disguise/components/Calculator";
import { DisguiseSetup } from "@/features/disguise/components/DisguiseSetup";
import { QuickExitButton } from "@/features/disguise/components/QuickExitButton";
import { RestartWithAccount } from "@/features/disguise/components/RestartWithAccount";
import { profileCheck } from "@/features/auth/domain/profileAccess";
import { isDisguised, modeFromAccount } from "../domain/appMode";
import { AppModeContext } from "../hooks/AppModeContext";
import { useAppGate } from "../hooks/useAppGate";
import { useIdleLock } from "../hooks/useIdleLock";
import { useSignedInRole } from "../hooks/useSignedInRole";
import { deviceTour } from "../data/tourStore";
import { deviceModeForTour, tourVersion } from "../domain/tour";
import { signInIntent } from "@/features/auth/domain/signInIntent";
import { FirstAccessTour } from "./FirstAccessTour";

type Props = { children: ReactNode; setupFooter?: ReactNode };

/**
 * Primeiro acesso: tour. Usuária: calculadora (ou criação do código) antes do app.
 * Depois de criar o código ela volta à calculadora e entra com ele (issue #180).
 * Estabelecimento: o app direto, sem disfarce, também quando a conta já está
 * logada e o aparelho ainda está no tour ou na criação do código.
 */
export function AppGate({ children, setupFooter }: Props) {
  const { gate, mode, open, chooseMode, resetMode, lock, restart, codeSaved } = useAppGate();
  const [restarting, setRestarting] = useState(false);
  const ctx = useMemo(() => ({ mode, chooseMode, resetMode, lockForNewCode: codeSaved }), [mode, chooseMode, resetMode, codeSaved]);
  const disguisedOpen = gate === "open" && isDisguised(mode);
  const onActivity = useIdleLock(disguisedOpen, lock);
  // Estabelecimento logado: nada de tour de novo nem de código do disfarce.
  const role = useSignedInRole(gate !== "loading" && mode !== "company");
  const follow = modeFromAccount(gate, role, mode);
  useEffect(() => {
    if (follow && !profileCheck.pending) void chooseMode(follow);
  }, [follow, chooseMode]);

  return (
    <AppModeContext.Provider value={ctx}>
      <StatusBar style={gate === "locked" || gate === "setup" ? "light" : "auto"} />
      {gate === "tour" && (
        <FirstAccessTour
          onFinish={(choice) => {
            // A conta que entrar depois neste aparelho não vê o mesmo tour duas vezes.
            void deviceTour.set(choice, tourVersion(choice));
            // Pesquisadora: sem código do disfarce; Entrar e Criar conta já abrem em "Equipe".
            signInIntent.set(choice === "team" ? "team" : null);
            void chooseMode(deviceModeForTour(choice));
          }}
        />
      )}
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
