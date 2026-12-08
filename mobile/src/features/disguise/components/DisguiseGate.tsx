import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { useDisguiseGate } from "../hooks/useDisguiseGate";
import { Calculator } from "./Calculator";
import { DisguiseSetup } from "./DisguiseSetup";

type Props = { children: ReactNode; setupFooter?: ReactNode };

/** Mostra o app só depois do código; antes disso, a calculadora (ou a criação do código). */
export function DisguiseGate({ children, setupFooter }: Props) {
  const { gate, open } = useDisguiseGate();
  return (
    <>
      <StatusBar style={gate === "locked" ? "light" : "auto"} />
      {gate === "setup" && <DisguiseSetup onDone={open} footer={setupFooter} />}
      {gate === "locked" && <Calculator onUnlock={open} />}
      {gate === "open" && children}
    </>
  );
}
