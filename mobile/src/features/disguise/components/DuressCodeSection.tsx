import { useCallback, useEffect, useState } from "react";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { confirmDialog } from "@/shared/ui/confirm";
import { Body } from "@/shared/ui/Screen";
import { secureDisguiseCodeStore, type DisguiseCodeStore } from "../data/disguiseCodeStore";
import { ChangeDisguiseCodeButton } from "./ChangeDisguiseCodeButton";

const EXPLAIN = "Código de coação: se alguém obrigar você a abrir o app, digite este outro código. A calculadora só faz a conta e não abre o app.";

/** Criar, trocar ou remover o código de coação, em Minha conta (issue #141). */
export function DuressCodeSection({ onNotice, store = secureDisguiseCodeStore }: { onNotice: (text: string) => void; store?: DisguiseCodeStore }) {
  const [has, setHas] = useState(false);
  const refresh = useCallback(() => void store.hasDuress().then(setHas, () => setHas(false)), [store]);
  useEffect(refresh, [refresh]);

  const remove = useGuardedAction(async () => {
    const ok = await confirmDialog({ title: "Remover o código de coação?", message: "Só o seu código principal vai continuar valendo.", confirmLabel: "Remover" });
    if (!ok) return;
    await store.clearDuress().catch(() => undefined);
    refresh();
    onNotice("Código de coação removido.");
  });

  return (
    <>
      <Body muted>{EXPLAIN}</Body>
      <ChangeDisguiseCodeButton
        purpose="duress"
        label={has ? "Trocar código de coação" : "Criar código de coação"}
        onChanged={() => {
          refresh();
          onNotice("Código de coação salvo.");
        }}
      />
      {has ? <ActionButton label="Remover código de coação" busy={remove.isRunning} onPress={() => void remove.trigger()} /> : null}
    </>
  );
}
