import { StyleSheet, Text, View } from "react-native";
import { usePalette } from "@/shared/ui/theme";

const PIN_SIZE = 34;
const DOT_SIZE = 20;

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
  return <View accessibilityLabel="Você está aqui" style={[styles.me, { backgroundColor: palette.location, borderColor: palette.background }]} />;
}

const styles = StyleSheet.create({
  pin: { width: PIN_SIZE, height: PIN_SIZE, borderRadius: PIN_SIZE / 2, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  pinText: { fontSize: 16, fontWeight: "800" },
  me: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2, borderWidth: 3 },
});
