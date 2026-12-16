import { useState } from "react";
import { Linking, Platform, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { API_URL } from "@/shared/config/env";
import { ActionButton } from "@/shared/ui/ActionButton";
import { TextLink } from "@/shared/ui/TextLink";
import { radius, spacing, useDepth, usePalette } from "@/shared/ui/theme";
import { storageNotice } from "../data/storageNotice";

/**
 * Aviso de cookies e localização na web (LGPD). Só existem dados necessários
 * (sessão, código e preferências), então não há rastreador para recusar. O texto
 * não cita o projeto porque pode aparecer sobre o disfarce.
 */
export function StorageNotice() {
  const p = usePalette();
  const depth = useDepth();
  const { bottom } = useSafeAreaInsets();
  const [visible, setVisible] = useState(() => Platform.OS === "web" && !storageNotice.seen());
  if (!visible) return null;
  return (
    <View pointerEvents="box-none" style={[styles.host, { paddingBottom: bottom + spacing.sm }]}>
      <View testID="aviso-cookies" accessibilityRole="summary" style={[styles.card, depth, { backgroundColor: p.surface3, borderColor: p.border }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Cookies e localização</Text>
        <Text style={[styles.text, { color: p.muted }]}>
          Guardamos neste navegador só o necessário para o app funcionar: sua sessão e suas preferências. Sem anúncios nem rastreadores. A localização só é usada se você permitir.
        </Text>
        <View style={styles.actions}>
          <TextLink label="Política de privacidade" onPress={() => void Linking.openURL(`${API_URL}/privacidade.html`)} />
          <View style={styles.accept}>
            <ActionButton
              testID="aviso-cookies-ok"
              label="Entendi"
              variant="primary"
              onPress={() => {
                storageNotice.accept();
                setVisible(false);
              }}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.sm, alignItems: "center" },
  card: { width: "100%", maxWidth: 560, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  title: { fontSize: 16, fontWeight: "800" },
  text: { fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  accept: { minWidth: 120 },
});
