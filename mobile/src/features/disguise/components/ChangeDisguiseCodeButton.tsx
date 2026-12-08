import { useState } from "react";
import { Modal } from "react-native";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { ActionButton } from "@/shared/ui/ActionButton";
import { DisguiseSetup } from "./DisguiseSetup";

/**
 * Única entrada para trocar o código, a partir de Minha conta (issue #56).
 * O fluxo continua sendo o do disfarce, aberto por cima em tela cheia.
 */
export function ChangeDisguiseCodeButton({ onChanged }: { onChanged?: () => void }) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReduceMotion();
  return (
    <>
      <ActionButton label="Trocar código do disfarce" onPress={() => setOpen(true)} />
      <Modal visible={open} animationType={reduceMotion ? "none" : "slide"} presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
        <DisguiseSetup
          changing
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
