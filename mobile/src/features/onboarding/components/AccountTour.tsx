import { ArrowLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useTeam } from "@/features/team/hooks/useTeam";
import { useAndroidBack } from "@/shared/hooks/useAndroidBack";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Enter } from "@/shared/ui/motion";
import { MIN_TOUCH, spacing, usePalette } from "@/shared/ui/theme";
import { accountTour, deviceTour } from "../data/tourStore";
import { accountNeedsTour, accountSlides, tourProfileOf, tourVersion } from "../domain/tour";
import { accountTourDoneStore, TOUR_WAIT_MS } from "../domain/tourTurn";
import { Slide } from "./TourSlide";

/**
 * Tour da conta: toda conta que ainda não viu a versão atual do tour do seu
 * perfil vê o tour, mesmo que já use o app há tempo. Passo novo no tour = versão
 * nova = todas as contas daquele perfil veem de novo, do começo.
 */
export function AccountTour() {
  const p = usePalette();
  const { user, profile, profileChecked, admin } = useAuth();
  const { team, known } = useTeam();
  const [show, setShow] = useState(false);
  const [index, setIndex] = useState(0);
  const uid = user?.uid ?? null;
  const role = profileChecked && known && profile ? tourProfileOf(profile.role, team, admin) : null;

  useEffect(() => {
    setShow(false);
    setIndex(0);
    if (!uid || !role) return;
    let alive = true;
    void (async () => {
      const [seen, onDevice] = await Promise.all([accountTour.get(uid).catch(() => undefined), deviceTour.get(role)]);
      if (!alive) return;
      const need = accountNeedsTour(role, seen, onDevice);
      // Com o tour na tela as dicas do mapa esperam; em qualquer outro caso (até leitura com erro), seguem.
      accountTourDoneStore.set(need === "show" ? null : uid);
      if (need === "show") setShow(true);
      if (need === "credit") await accountTour.set(uid, tourVersion(role)).catch(() => undefined);
    })();
    return () => {
      alive = false;
    };
  }, [uid, role]);

  // Perfil ou leitura do tour sem resposta: as dicas do mapa não ficam presas.
  useEffect(() => {
    if (!uid || show) return;
    const timer = setTimeout(() => accountTourDoneStore.set(uid), TOUR_WAIT_MS);
    return () => clearTimeout(timer);
  }, [uid, show]);

  useAndroidBack(() => {
    if (!show || index === 0) return false;
    setIndex((i) => i - 1);
    return true;
  });

  if (!show || !uid || !role) return null;
  const slides = accountSlides(role);
  const last = index === slides.length - 1;
  const finish = () => {
    setShow(false);
    accountTourDoneStore.set(uid);
    void deviceTour.set(role, tourVersion(role));
    void accountTour.set(uid, tourVersion(role)).catch(() => undefined);
  };
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: p.background }]}>
      <SafeAreaView testID="account-tour" edges={["top", "bottom", "left", "right"]} style={styles.flex}>
        <View style={styles.top}>
          {index > 0 ? (
            <Pressable testID="tour-back" accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={8} onPress={() => setIndex(index - 1)} style={styles.back}>
              <ArrowLeft size={26} color={p.text} />
            </Pressable>
          ) : (
            <View style={styles.back} />
          )}
          <View accessible accessibilityLabel={`Passo ${index + 1} de ${slides.length}`} style={styles.dots}>
            {slides.map((_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i === index ? p.primary : p.dotIdle, width: i === index ? 22 : 8 }]} />
            ))}
          </View>
          <View style={styles.back} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Enter key={index} from="right"><Slide slide={slides[index]!} /></Enter>
        </ScrollView>
        <View style={[styles.bar, { borderTopColor: p.border }]}>
          <ActionButton testID="tour-next" label={last ? "Começar" : "Continuar"} variant="primary" onPress={() => (last ? finish() : setIndex(index + 1))} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  back: { minHeight: MIN_TOUCH - 8, justifyContent: "center", width: 96 },
  dots: { flexDirection: "row", gap: 6, alignItems: "center" },
  dot: { height: 8, borderRadius: 4 },
  content: { flexGrow: 1, justifyContent: "center", padding: spacing.lg },
  bar: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
