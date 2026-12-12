import { Bell, GraduationCap, House, UserRound, type LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { noSelect } from "@/shared/ui/noSelect";
import { depth, MIN_TOUCH, spacing, usePalette } from "@/shared/ui/theme";
import { PARTNER_TABS, type PartnerTab } from "../domain/partnerTabs";

const ICONS: Record<PartnerTab, LucideIcon> = { inicio: House, solicitacoes: Bell, formacao: GraduationCap, conta: UserRound };

/** Barra de abas do estabelecimento, com o número de pedidos em aberto em Solicitações. */
export function PartnerTabBar({ tab, onChange, waiting }: { tab: PartnerTab; onChange: (t: PartnerTab) => void; waiting: number }) {
  const p = usePalette();
  const { bottom } = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, depth, { backgroundColor: p.elevated, borderTopColor: p.primarySurface, paddingBottom: Math.max(bottom, spacing.xs) }]}>
      {PARTNER_TABS.map(({ id, label }) => {
        const Icon = ICONS[id];
        const on = id === tab;
        const color = on ? p.primary : p.muted;
        return (
          <Pressable
            key={id}
            testID={`tab-${id}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={id === "solicitacoes" && waiting > 0 ? `${label}, ${waiting} em aberto` : label}
            onPress={() => onChange(id)}
            style={[styles.tab, noSelect]}
          >
            <View style={[styles.pill, on && { backgroundColor: p.primarySurface }]}>
              <Icon color={color} size={22} strokeWidth={on ? 2.5 : 2} />
              {id === "solicitacoes" && waiting > 0 ? (
                <View style={[styles.badge, { backgroundColor: p.emergency }]}>
                  <Text selectable={false} style={styles.badgeText}>{waiting > 9 ? "9+" : waiting}</Text>
                </View>
              ) : null}
            </View>
            <Text selectable={false} style={[styles.label, { color, fontWeight: on ? "700" : "500" }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.xs },
  tab: { flex: 1, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center", gap: 2 },
  pill: { paddingHorizontal: 18, paddingVertical: 4, borderRadius: 16 },
  label: { fontSize: 12 },
  badge: { position: "absolute", top: -2, right: 6, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
});
