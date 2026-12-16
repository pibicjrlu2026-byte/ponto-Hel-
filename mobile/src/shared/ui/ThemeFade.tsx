import { useEffect, useRef, useState } from "react";
import { Animated, Platform, StyleSheet } from "react-native";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { NATIVE_DRIVER } from "./motion";
import { usePalette } from "./theme";

export const THEME_FADE_MS = 250;
const WEB_CLASS = "troca-de-tema";

/**
 * No navegador, o CSS faz a passagem: a transição só existe durante a troca,
 * para não atrasar toques e animações no resto do tempo.
 */
function installWebFade(): void {
  if (Platform.OS !== "web" || typeof document === "undefined" || typeof window.matchMedia !== "function") return;
  const style = document.createElement("style");
  style.textContent = `.${WEB_CLASS}, .${WEB_CLASS} * { transition: background-color ${THEME_FADE_MS}ms ease, color ${THEME_FADE_MS}ms ease, border-color ${THEME_FADE_MS}ms ease !important; } @media (prefers-reduced-motion: reduce) { .${WEB_CLASS}, .${WEB_CLASS} * { transition: none !important; } }`;
  document.head.appendChild(style);
  let timer: ReturnType<typeof setTimeout> | undefined;
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
    document.documentElement.classList.add(WEB_CLASS);
    clearTimeout(timer);
    timer = setTimeout(() => document.documentElement.classList.remove(WEB_CLASS), THEME_FADE_MS + 100);
  });
}
installWebFade();

/** No celular, o fundo do tema anterior some devagar por cima do novo, sem clarão. */
export function ThemeFade() {
  const { background } = usePalette();
  const reduce = useReduceMotion();
  const [shown, setShown] = useState(background);
  const [leaving, setLeaving] = useState<string | null>(null);
  if (shown !== background) {
    setShown(background);
    setLeaving(Platform.OS === "web" || reduce ? null : shown);
  }
  return leaving ? <Veil key={leaving} color={leaving} onDone={() => setLeaving(null)} /> : null;
}

function Veil({ color, onDone }: { color: string; onDone: () => void }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const run = Animated.timing(opacity, { toValue: 0, duration: THEME_FADE_MS, useNativeDriver: NATIVE_DRIVER });
    run.start(({ finished }) => finished && done.current());
    return () => run.stop();
  }, [opacity]);
  return <Animated.View testID="troca-de-tema" style={[StyleSheet.absoluteFill, styles.veil, { backgroundColor: color, opacity }]} />;
}

const styles = StyleSheet.create({ veil: { zIndex: 100, pointerEvents: "none" } });
