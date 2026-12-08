import { StyleSheet, Text } from "react-native";
import { Body, Card } from "@/shared/ui/Screen";
import { usePalette } from "@/shared/ui/theme";

/** Código grande e selecionável; o leitor de tela soletra. */
export function InviteCodeCard({ code, hint }: { code: string; hint: string }) {
  const palette = usePalette();
  return (
    <Card>
      <Text selectable style={[styles.code, { color: palette.text }]} accessibilityLabel={`Código ${code.split("").join(" ")}`}>
        {code}
      </Text>
      <Body muted>{hint}</Body>
    </Card>
  );
}

const styles = StyleSheet.create({ code: { fontSize: 32, fontWeight: "700", letterSpacing: 4, textAlign: "center" } });
