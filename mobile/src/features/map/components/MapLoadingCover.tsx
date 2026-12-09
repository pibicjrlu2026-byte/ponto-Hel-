import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet } from "react-native";
import { useReduceMotion } from "@/shared/a11y/useReduceMotion";
import { usePalette } from "@/shared/ui/theme";

const FADE_MS = 250;
/** Se o mapa nunca avisar que carregou (sem internet, por exemplo), a capa sai mesmo assim. */
const MAX_COVER_MS = 8000;

/**
 * Capa com a cor do tema por cima do mapa enquanto ele carrega (issue #155): a
 * superfície nativa do mapa nasce preta e, no tema claro, parecia erro.
 */
export function MapLoadingCover({ loaded }: { loaded: boolean }) {
  const palette = usePalette();
  const reduceMotion = useReduceMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const [gone, setGone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), MAX_COVER_MS);
    return () => clearTimeout(timer);
  }, []);

  const hide = loaded || timedOut;
  useEffect(() => {
    if (!hide) return;
    if (reduceMotion) return setGone(true);
    Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(() => setGone(true));
  }, [hide, opacity, reduceMotion]);

  if (gone) return null;
  return <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { backgroundColor: palette.background, opacity }]} />;
}
