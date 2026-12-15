import { useState } from "react";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { InviteCodeField } from "@/features/invites/components/InviteCodeField";
import type { useResearcher } from "../hooks/useResearcher";

type RedeemAction = ReturnType<typeof useResearcher>["redeem"];

export function ResearcherCodeForm({ redeem, error }: { redeem: RedeemAction; error: string | null }) {
  const [code, setCode] = useState("");

  return (
    <>
      <Body>Informe seu código para ativar o acesso.</Body>
      <InviteCodeField value={code} onChangeText={setCode} testID="codigo-pesquisadora" />
      <ErrorText>{error}</ErrorText>
      <ActionButton testID="ativar-pesquisadora" label="Ativar acesso" variant="primary" disabled={code.trim().length < 8} busy={redeem.isRunning} busyLabel="Conferindo…" onPress={() => void redeem.trigger(code)} />
    </>
  );
}
