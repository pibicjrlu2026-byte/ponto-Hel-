import { useState, type ReactNode } from "react";
import { Modal } from "react-native";
import { useAppMode } from "@/features/onboarding/hooks/AppModeContext";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { ActionButton } from "@/shared/ui/ActionButton";
import type { SetupPurpose } from "../domain/setupMachine";
import { DisguiseSetup } from "./DisguiseSetup";

type Props = {
  onChanged?: () => void;
  purpose?: SetupPurpose;
  label?: string;
  /** Outro gatilho no lugar do botão (ex.: linha do menu de Minha conta). */
  renderTrigger?: (open: () => void) => ReactNode;
};

/**
 * Única entrada para trocar o código, a partir de Minha conta (issue #56).
 * O fluxo continua sendo o do disfarce, aberto por cima em tela cheia.
 * Também cria o código de coação (issue #141). Trocar o código principal
 * leva à calculadora: ela entra digitando o código novo (issue #180).
 */
export function ChangeDisguiseCodeButton({ onChanged, purpose = "main", label = "Trocar código do disfarce", renderTrigger }: Props) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReduceMotion();
  const { lockForNewCode } = useAppMode();
  const show = () => setOpen(true);
  return (
    <>
      {renderTrigger ? renderTrigger(show) : <ActionButton label={label} onPress={show} />}
      <Modal visible={open} animationType={reduceMotion ? "none" : "slide"} presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
        <DisguiseSetup
          changing
          purpose={purpose}
          onCancel={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            onChanged?.();
            if (purpose === "main") lockForNewCode();
          }}
        />
      </Modal>
    </>
  );
}
