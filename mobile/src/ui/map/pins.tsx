import { StyleSheet, Text, View } from "react-native";
import { usePalette } from "@/ui/theme";

export function PointPin({ name }: { name: string }) {
  const palette = usePalette();
  return (
    <View accessibilityLabel={`Ponto de acolhimento: ${name}`} style={[styles.pin, { backgroundColor: palette.primary, borderColor: palette.background }]}>
      <Text style={[styles.pinText, { color: palette.onPrimary }]}>H</Text>
    </View>
  );
}

export function MeDot() {
  const palette = usePalette();
  return <View accessibilityLabel="Você está aqui" style={[styles.me, { borderColor: palette.background }]} />;
}

const styles = StyleSheet.create({
  pin: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  pinText: { fontSize: 16, fontWeight: "800" },
  me: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#1a73e8", borderWidth: 3 },
});
