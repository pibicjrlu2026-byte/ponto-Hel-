import { Animated, Pressable, StyleSheet, Text, type PressableProps } from "react-native";
import { usePressMotion } from "./motion";
import { noSelect } from "./noSelect";
import { fontSize, MIN_TOUCH, radius, usePalette, type Palette } from "./theme";

/** "destructive": confirma algo que desativa ou apaga. "link": só o texto, para ações de apoio (Esqueceu a senha?, Criar conta). */
export type ButtonVariant = "primary" | "secondary" | "danger" | "destructive" | "emergency" | "link";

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

function colorsFor(variant: ButtonVariant, selected: boolean, choice: boolean, p: Palette): { background: string; text: string; border: string } {
  if (choice) {
    return {
      background: selected ? p.primarySurface : p.surface,
      text: selected ? p.primary : p.text,
      border: selected ? p.primary : p.border,
    };
  }
  if (selected || variant === "primary") return { background: p.primary, text: p.onPrimary, border: "transparent" };
  if (variant === "destructive") return { background: p.destructive, text: p.onDestructive, border: "transparent" };
  if (variant === "emergency") return { background: p.emergency, text: p.onEmergency, border: "transparent" };
  if (variant === "link") return { background: "transparent", text: p.muted, border: "transparent" };
  return { background: p.surface, text: variant === "danger" ? p.danger : p.text, border: "transparent" };
}

const PRESSED_OPACITY = 0.9;

/**
 * Botão com altura mínima (nunca altura fixa), texto que quebra linha em vez de
 * cortar e nome acessível igual ao texto visível (issues #72 e #73).
 */
export function ActionButton({ label, busyLabel, busy = false, variant = "secondary", selected = false, pill = false, disabled, accessibilityState, onPressIn, onPressOut, ...rest }: Props) {
  const palette = usePalette();
  const text = busy && busyLabel ? busyLabel : label;
  const inactive = Boolean(disabled) || busy;
  const choice = rest.accessibilityRole === "radio" || rest.accessibilityRole === "checkbox";
  const colors = inactive
    ? { background: palette.disabledSurface, text: palette.disabledText, border: palette.border }
    : colorsFor(variant, selected, choice, palette);
  const motion = usePressMotion(inactive);
  return (
    <Animated.View style={motion.style}>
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
      onPressIn={(e) => {
        motion.onPressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        motion.onPressOut();
        onPressOut?.(e);
      }}
      style={({ pressed }) => [
        styles.base,
        noSelect,
        pill && { borderRadius: radius.pill },
        {
          backgroundColor: colors.background,
          borderColor: choice ? colors.border : "transparent",
          borderWidth: choice ? (selected ? 2 : 1) : 0,
          ...(choice ? { borderRadius: radius.pill } : {}),
          opacity: pressed && !inactive ? PRESSED_OPACITY : 1,
        },
      ]}
      {...rest}
    >
      <Text style={[styles.label, variant === "link" && styles.link, { color: colors.text }]}>{text}</Text>
    </Pressable>
    </Animated.View>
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
  label: { fontSize: fontSize.button, fontWeight: "600", textAlign: "center", letterSpacing: 0.1 },
  link: { fontWeight: "500" },
});
