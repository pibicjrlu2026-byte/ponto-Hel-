import { StatusBar } from "expo-status-bar";
import { useMemo, type ReactNode } from "react";
import { Calculator } from "@/features/disguise/components/Calculator";
import { DisguiseSetup } from "@/features/disguise/components/DisguiseSetup";
import { AppModeContext } from "../hooks/AppModeContext";
import { useAppGate } from "../hooks/useAppGate";
import { FirstAccessTour } from "./FirstAccessTour";

type Props = { children: ReactNode; setupFooter?: ReactNode };

/**
 * Primeiro acesso: tour. Usuária: calculadora (ou criação do código) antes do app.
 * Estabelecimento: o app direto, sem disfarce.
 */
export function AppGate({ children, setupFooter }: Props) {
  const { gate, mode, open, chooseMode, resetMode } = useAppGate();
  const ctx = useMemo(() => ({ mode, chooseMode, resetMode }), [mode, chooseMode, resetMode]);
  return (
    <AppModeContext.Provider value={ctx}>
      <StatusBar style={gate === "locked" || gate === "setup" ? "light" : "auto"} />
      {gate === "tour" && <FirstAccessTour onFinish={(m) => void chooseMode(m)} />}
      {gate === "setup" && <DisguiseSetup onDone={open} footer={setupFooter} />}
      {gate === "locked" && <Calculator onUnlock={open} />}
      {gate === "open" && children}
    </AppModeContext.Provider>
  );
}
