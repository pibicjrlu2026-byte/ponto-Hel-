import { useState } from "react";
import { Modal } from "react-native";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { ActionButton } from "@/shared/ui/ActionButton";
import type { SetupPurpose } from "../domain/setupMachine";
import { DisguiseSetup } from "./DisguiseSetup";

type Props = { onChanged?: () => void; purpose?: SetupPurpose; label?: string };

/**
 * Única entrada para trocar o código, a partir de Minha conta (issue #56).
 * O fluxo continua sendo o do disfarce, aberto por cima em tela cheia.
 * Também cria o código de coação (issue #141).
 */
export function ChangeDisguiseCodeButton({ onChanged, purpose = "main", label = "Trocar código do disfarce" }: Props) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReduceMotion();
  return (
    <>
      <ActionButton label={label} onPress={() => setOpen(true)} />
      <Modal visible={open} animationType={reduceMotion ? "none" : "slide"} presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
        <DisguiseSetup
          changing
          purpose={purpose}
          onCancel={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            onChanged?.();
          }}
        />
      </Modal>
    </>
  );
}
