import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Platform, type StyleProp, type ViewStyle } from "react-native";
import { useReduceMotion } from "../hooks/useReduceMotion";

/** No navegador não há driver nativo: sem isto o React Native avisa no console a cada animação. */
export const NATIVE_DRIVER = Platform.OS !== "web";
const ENTER_MS = 220;

/** Transição de CSS, só na web (no celular a mudança vem do LayoutAnimation ou do Animated). */
export const webTransition = (properties: string, ms = 200): ViewStyle =>
  Platform.OS === "web" ? ({ transitionProperty: properties, transitionDuration: `${ms}ms`, transitionTimingFunction: "ease-out" } as unknown as ViewStyle) : {};

type EnterProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Atraso em ms, para itens que entram em sequência. */
  delay?: number;
  from?: "bottom" | "right" | "none";
  testID?: string;
};

/**
 * Entrada suave de uma tela, aba ou cartão: aparece e desliza poucos pixels.
 * Trocar a `key` repete a animação. Com "remover animações" ligado, aparece direto.
 */
export function Enter({ children, style, delay = 0, from = "bottom", testID }: EnterProps) {
  const reduce = useReduceMotion();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return progress.setValue(1);
    const run = Animated.timing(progress, { toValue: 1, duration: ENTER_MS, delay, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER });
    run.start();
    return () => run.stop();
  }, [progress, delay, reduce]);
  const shift = progress.interpolate({ inputRange: [0, 1], outputRange: [from === "none" ? 0 : 14, 0] });
  return (
    <Animated.View testID={testID} style={[style, { opacity: progress, transform: [from === "right" ? { translateX: shift } : { translateY: shift }] }]}>
      {children}
    </Animated.View>
  );
}

/** Pequeno salto quando `active` liga (aba escolhida, marca de concluído). */
export function Pop({ active = true, children }: { active?: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active || reduce) return scale.setValue(1);
    scale.setValue(0.7);
    const run = Animated.spring(scale, { toValue: 1, friction: 4, tension: 140, useNativeDriver: NATIVE_DRIVER });
    run.start();
    return () => run.stop();
  }, [active, reduce, scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

const PRESSED_SCALE = 0.96;

/** Afundar ao tocar e voltar com mola ao soltar. Espalhe `handlers` no Pressable e use `style` em volta. */
export function usePressMotion(disabled = false) {
  const reduce = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const to = (toValue: number) => {
    if (reduce || disabled) return;
    Animated.spring(scale, { toValue, speed: 40, bounciness: toValue === 1 ? 10 : 0, useNativeDriver: NATIVE_DRIVER }).start();
  };
  return { style: { transform: [{ scale }] }, onPressIn: () => to(PRESSED_SCALE), onPressOut: () => to(1) };
}

/** Blocos de carregamento: vão e voltam devagar entre dois tons próximos, sem clarão. */
export function Pulse({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduce) return opacity.setValue(1);
    const step = (toValue: number) => Animated.timing(opacity, { toValue, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER });
    const loop = Animated.loop(Animated.sequence([step(0.6), step(1)]));
    loop.start();
    return () => loop.stop();
  }, [opacity, reduce]);
  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}
