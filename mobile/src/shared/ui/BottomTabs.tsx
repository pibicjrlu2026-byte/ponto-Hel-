import type { LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pop, webTransition } from "./motion";
import { noSelect } from "./noSelect";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { MIN_TOUCH, spacing, useDepth, usePalette } from "./theme";

export type BottomTab<T extends string> = { id: T; label: string; icon: LucideIcon; badge?: number };

/** Barra de abas embaixo, com sombra vinho e um número opcional em cada aba. */
export function BottomTabs<T extends string>({ tabs, value, onChange }: { tabs: BottomTab<T>[]; value: T; onChange: (t: T) => void }) {
  const p = usePalette();
  const depth = useDepth();
  const reduceMotion = useReduceMotion();
  const { bottom } = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, depth, { backgroundColor: p.footer, borderTopColor: p.primarySurface, paddingBottom: Math.max(bottom, spacing.xs) }]}>
      {tabs.map(({ id, label, icon: Icon, badge = 0 }) => {
        const on = id === value;
        const color = on ? p.primary : p.muted;
        return (
          <Pressable
            key={id}
            testID={`tab-${id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={badge > 0 ? `${label}, ${badge}` : label}
            onPress={() => onChange(id)}
            style={({ pressed }) => [styles.tab, noSelect, pressed && !reduceMotion && styles.pressed]}
          >
            <View style={[styles.pill, webTransition("background-color"), on && { backgroundColor: p.primarySurface }]}>
              <Pop active={on}><Icon color={color} size={24} strokeWidth={on ? 2.5 : 2} /></Pop>
              {badge > 0 ? (
                <View style={[styles.badge, { backgroundColor: p.emergency }]}>
                  <Text selectable={false} style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
                </View>
              ) : null}
            </View>
            <Text numberOfLines={1} selectable={false} style={[styles.label, { color, fontWeight: on ? "700" : "500" }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.xs },
  tab: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center", gap: 2 },
  pill: { paddingHorizontal: 18, paddingVertical: 4, borderRadius: 16 },
  label: { fontSize: 12 },
  pressed: { opacity: 0.86, transform: [{ scale: 0.97 }] },
  badge: { position: "absolute", top: -2, right: 6, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
});
