import { Download, RefreshCw, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { buildInfo } from "@/shared/config/buildInfo";
import { noSelect } from "@/shared/ui/noSelect";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { latestApk, reloadWithFreshCache, serverWebBuild } from "../data/updateSource";
import { apkUpdate, AUTO_RELOAD_WINDOW_MS, webUpdate, type UpdateState } from "../domain/updates";

const CHECK_EVERY_MS = 10 * 60 * 1000;
const RUNNING_WEB_BUILD = process.env.EXPO_PUBLIC_WEB_BUILD;
const startedAt = Date.now();

async function check(): Promise<UpdateState> {
  if (Platform.OS === "web") return webUpdate(RUNNING_WEB_BUILD, await serverWebBuild().catch(() => null));
  const b = buildInfo();
  return apkUpdate(b.versionCode, b.commit, await latestApk().catch(() => null));
}

/**
 * "Atualização pendente": no APK, quando a release do repositório tem uma build
 * mais nova; no app web, quando o servidor tem build nova (logo ao abrir, limpa
 * o cache e recarrega sozinho; depois, avisa). Fica só dentro do app (nunca na
 * calculadora) e some por esta sessão se ela fechar.
 */
export function UpdateNotice() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<UpdateState>({ kind: "none" });
  const [hidden, setHidden] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    const run = async () => {
      const next = await check();
      if (!alive.current) return;
      if (next.kind === "web" && Date.now() - startedAt < AUTO_RELOAD_WINDOW_MS) {
        await reloadWithFreshCache(next.build);
        return;
      }
      setState(next);
    };
    void run();
    const timer = setInterval(() => void run(), CHECK_EVERY_MS);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void run();
    });
    return () => {
      alive.current = false;
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  if (state.kind === "none" || hidden) return null;
  const apk = state.kind === "apk";
  const Icon = apk ? Download : RefreshCw;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + 72 }]}>
      <View testID="aviso-atualizacao" accessibilityRole="alert" style={[styles.card, { backgroundColor: p.elevated, borderColor: p.primary }]}>
        <Icon color={p.primary} size={22} />
        <View style={styles.grow}>
          <Text style={[styles.title, { color: p.text }]}>Atualização pendente</Text>
          <Text style={[styles.text, { color: p.muted }]}>
            {apk ? `A versão ${state.latest.version} já está disponível. A sua é a ${buildInfo().version}.` : "Há uma versão nova do app."}
          </Text>
          <Pressable
            testID="atualizar-agora"
            accessibilityRole="button"
            onPress={() => (apk ? void Linking.openURL(state.latest.url) : void reloadWithFreshCache(state.build))}
            style={[styles.button, noSelect, { backgroundColor: p.primary }]}
          >
            <Text style={[styles.buttonText, { color: p.onPrimary }]}>{apk ? "Baixar a atualização" : "Atualizar agora"}</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" hitSlop={10} onPress={() => setHidden(true)} style={noSelect}>
          <X color={p.muted} size={20} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: spacing.md, right: spacing.md },
  card: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, elevation: 6, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  grow: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: "800" },
  text: { fontSize: 14 },
  button: { alignSelf: "flex-start", borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, marginTop: 4 },
  buttonText: { fontSize: 14, fontWeight: "800" },
});
