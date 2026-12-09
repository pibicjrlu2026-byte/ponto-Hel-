import { Pressable, StyleSheet, Text, type PressableProps } from "react-native";
import { fontSize, MIN_TOUCH, radius, usePalette, type Palette } from "./theme";

/** "link": só o texto, para ações de apoio (Esqueceu a senha?, Criar conta). */
export type ButtonVariant = "primary" | "secondary" | "danger" | "emergency" | "link";

type Props = Omit<PressableProps, "children" | "style" | "accessibilityLabel"> & {
  label: string;
  busyLabel?: string;
  busy?: boolean;
  variant?: ButtonVariant;
  /** Para grupos de opções (nota, papel, desfecho): destaca a escolhida. */
  selected?: boolean;
  /** Cantos totalmente arredondados (botão principal de Entrar e Criar conta). */
  pill?: boolean;
};

function colorsFor(variant: ButtonVariant, selected: boolean, p: Palette) {
  if (selected || variant === "primary") return { background: p.primary, text: p.onPrimary };
  if (variant === "emergency") return { background: p.emergency, text: p.onEmergency };
  if (variant === "link") return { background: "transparent", text: p.muted };
  return { background: p.surface, text: variant === "danger" ? p.danger : p.text };
}

const DISABLED_OPACITY = 0.6;
const PRESSED_OPACITY = 0.9;
/** Retorno imediato ao tocar: encolhe um pouco, sem esperar animação. */
const PRESSED_SCALE = 0.97;

/**
 * Botão com altura mínima (nunca altura fixa), texto que quebra linha em vez de
 * cortar e nome acessível igual ao texto visível (issues #72 e #73).
 */
export function ActionButton({ label, busyLabel, busy = false, variant = "secondary", selected = false, pill = false, disabled, accessibilityState, ...rest }: Props) {
  const palette = usePalette();
  const text = busy && busyLabel ? busyLabel : label;
  const inactive = Boolean(disabled) || busy;
  const colors = colorsFor(variant, selected, palette);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{
        busy,
        disabled: inactive,
        ...(rest.accessibilityRole === "radio" ? { checked: selected } : selected ? { selected } : {}),
        ...accessibilityState,
      }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        pill && { borderRadius: radius.pill },
        variant === "secondary" && !selected && { borderColor: palette.border, borderWidth: StyleSheet.hairlineWidth },
        { backgroundColor: colors.background, opacity: inactive ? DISABLED_OPACITY : pressed ? PRESSED_OPACITY : 1, transform: [{ scale: pressed && !inactive ? PRESSED_SCALE : 1 }] },
      ]}
      {...rest}
    >
      <Text style={[styles.label, variant === "link" && styles.link, { color: colors.text }]}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: fontSize.button, fontWeight: "700", textAlign: "center", letterSpacing: 0.2 },
  link: { fontWeight: "500" },
});
