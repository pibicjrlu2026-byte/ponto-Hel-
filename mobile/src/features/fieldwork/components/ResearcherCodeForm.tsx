import { useState } from "react";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import type { useResearcher } from "../hooks/useResearcher";

type RedeemAction = ReturnType<typeof useResearcher>["redeem"];

export function ResearcherCodeForm({ redeem, error }: { redeem: RedeemAction; error: string | null }) {
  const [code, setCode] = useState("");

  return (
    <>
      <Body>Informe o código individual enviado pela coordenação para ativar o acesso de pesquisadora. Ele é de uso único e vale por sete dias.</Body>
      <Field label="Código de pesquisadora" value={code} onChangeText={setCode} maxLength={40} autoCapitalize="characters" autoCorrect={false} testID="codigo-pesquisadora" />
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="ativar-pesquisadora" label="Ativar perfil de pesquisadora" variant="primary" disabled={code.trim().length < 8} busy={redeem.isRunning} busyLabel="Conferindo…" onPress={() => void redeem.trigger(code)} />
    </>
  );
}
