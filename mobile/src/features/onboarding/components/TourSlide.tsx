import { Award, BarChart3, BellRing, Calculator, ListChecks, MapPin, Store, UserRound, UsersRound, Vibrate, type LucideIcon } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { Pop } from "@/shared/ui/motion";
import { spacing, usePalette } from "@/shared/ui/theme";
import type { TourIcon, TourSlide } from "../domain/tour";

const ICONS: Record<TourIcon, LucideIcon> = {
  map: MapPin,
  alert: BellRing,
  calculator: Calculator,
  vibrate: Vibrate,
  award: Award,
  user: UserRound,
  store: Store,
  list: ListChecks,
  report: BarChart3,
  users: UsersRound,
};

/** Uma ideia por tela: ícone, título e uma frase. */
export function Slide({ slide }: { slide: TourSlide }) {
  const p = usePalette();
  const Icon = ICONS[slide.icon];
  return (
    <View style={styles.slide}>
      <Pop>
        <View style={[styles.hero, { backgroundColor: p.primarySurface, borderColor: p.primary }]}>
          <Icon size={56} color={p.primary} strokeWidth={1.8} />
        </View>
      </Pop>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>{slide.title}</Text>
      <Text style={[styles.text, { color: p.muted }]}>{slide.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  slide: { alignItems: "center", gap: spacing.md },
  hero: { width: 128, height: 128, borderRadius: 64, borderWidth: 2, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  title: { fontSize: 28, fontWeight: "800", textAlign: "center", lineHeight: 34 },
  text: { fontSize: 18, textAlign: "center", lineHeight: 26, maxWidth: 340 },
});
