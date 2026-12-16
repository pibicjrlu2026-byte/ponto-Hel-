import { CircleAlert, CircleCheck } from "lucide-react-native";
import { useEffect, useSyncExternalStore } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Enter, Pop } from "./motion";
import { noSelect } from "./noSelect";
import { radius, spacing, useDepth, usePalette } from "./theme";
import { toastStore } from "./toast";

/**
 * Aviso curto no alto da tela. Fica dentro da porta do app: se a calculadora
 * voltar, o aviso some junto e nada do app aparece por cima do disfarce.
 */
export function ToastHost() {
  const p = usePalette();
  const depth = useDepth();
  const { top } = useSafeAreaInsets();
  const toast = useSyncExternalStore(toastStore.subscribe, toastStore.current, toastStore.current);
  useEffect(() => () => toastStore.dismiss(), []);
  if (!toast) return null;
  const ok = toast.tone === "success";
  const Icon = ok ? CircleCheck : CircleAlert;
  return (
    <Enter key={toast.id} style={[styles.host, { top: top + spacing.sm }]}>
      <Pressable testID="toast" accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLabel={toast.text} onPress={toastStore.dismiss} style={[styles.toast, depth, noSelect, { backgroundColor: p.surface3, borderColor: ok ? p.successBorder : p.dangerBorder }]}>
        {/* O aviso flutua sobre a tela: base opaca e a cor por cima. */}
        <View style={[StyleSheet.absoluteFill, styles.tint, { backgroundColor: ok ? p.successSurface : p.dangerSurface }]} />
        <Pop><Icon size={22} color={ok ? p.success : p.danger} strokeWidth={2.5} /></Pop>
        <Text style={[styles.text, { color: p.text }]}>{toast.text}</Text>
      </Pressable>
    </Enter>
  );
}

const styles = StyleSheet.create({
  host: { position: "absolute", left: spacing.md, right: spacing.md, alignItems: "center", zIndex: 50, pointerEvents: "box-none" },
  toast: { maxWidth: 480, width: "100%", flexDirection: "row", alignItems: "center", gap: spacing.sm, borderWidth: 1.5, borderRadius: radius.lg, padding: spacing.md },
  tint: { borderRadius: radius.lg - 2 },
  text: { flex: 1, fontSize: 15, fontWeight: "700", lineHeight: 21 },
});
