import type { LucideIcon } from "lucide-react-native";
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { noSelect } from "./noSelect";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { depth, MIN_TOUCH, spacing, usePalette } from "./theme";

export type BottomTab<T extends string> = { id: T; label: string; icon: LucideIcon; badge?: number };

/** Barra de abas embaixo, com sombra vinho e um número opcional em cada aba. */
export function BottomTabs<T extends string>({ tabs, value, onChange }: { tabs: BottomTab<T>[]; value: T; onChange: (t: T) => void }) {
  const p = usePalette();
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
            onPress={() => {
              if (on) return;
              if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              onChange(id);
            }}
            style={({ pressed }) => [styles.tab, on ? styles.tabSelected : styles.tabCollapsed, noSelect, pressed && !reduceMotion && styles.pressed]}
          >
            <View style={[styles.pill, on && { backgroundColor: p.primarySurface }]}>
              <Icon color={color} size={22} strokeWidth={on ? 2.5 : 2} />
              {badge > 0 ? (
                <View style={[styles.badge, { backgroundColor: p.emergency }]}>
                  <Text selectable={false} style={styles.badgeText}>{badge > 9 ? "9+" : badge}</Text>
                </View>
              ) : null}
            </View>
            {on ? <Text selectable={false} style={[styles.label, { color, fontWeight: "700" }]}>{label}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.xs },
  tab: { minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center", gap: 2 },
  tabSelected: { flexGrow: 1, flexBasis: 0 },
  tabCollapsed: { width: 64 },
  pill: { paddingHorizontal: 18, paddingVertical: 4, borderRadius: 16 },
  label: { fontSize: 12 },
  pressed: { opacity: 0.86, transform: [{ scale: 0.97 }] },
  badge: { position: "absolute", top: -2, right: 6, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
});
