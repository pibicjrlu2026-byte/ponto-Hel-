import { Linking, StyleSheet, Text, View } from "react-native";
import { CallButton } from "@/features/emergency/components/CallButton";
import { EMERGENCY_NUMBER, WOMEN_HELPLINE } from "@/features/emergency/emergencyNumber";
import { API_URL } from "@/shared/config/env";
import { currentTerritory, localServices } from "@/shared/config/territory";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, SectionTitle } from "@/shared/ui/Screen";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { HOW_TO_HELP_DONTS, HOW_TO_HELP_REVIEW_NOTE, HOW_TO_HELP_STEPS, PRINTABLE_PATH } from "../domain/howToHelp";

function Step({ index, title, detail }: { index: number; title: string; detail: string }) {
  const palette = usePalette();
  return (
    <View style={styles.step} accessible accessibilityLabel={`Passo ${index}: ${title}. ${detail}`}>
      <View style={[styles.number, { backgroundColor: palette.primary }]}>
        <Text style={[styles.numberText, { color: palette.onPrimary }]}>{index}</Text>
      </View>
      <View style={styles.stepText}>
        <Text style={[styles.stepTitle, { color: palette.text }]}>{title}</Text>
        <Text style={[styles.stepDetail, { color: palette.muted }]}>{detail}</Text>
      </View>
    </View>
  );
}

/** Resumo rápido do protocolo com os botões de ligação (Manual §6 e §8, issue #109). */
export function HowToHelpGuide() {
  return (
    <>
      <CallButton
        testID="guide-call-190"
        number={EMERGENCY_NUMBER}
        label={`Perigo imediato: ligar ${EMERGENCY_NUMBER}`}
        message="O discador abre com o número da Polícia Militar."
        variant="emergency"
      />
      <CallButton
        testID="guide-call-180"
        number={WOMEN_HELPLINE}
        label={`Orientação: ligar ${WOMEN_HELPLINE}`}
        message="O discador abre com a Central de Atendimento à Mulher (24 h, gratuita e sigilosa)."
      />

      {localServices().length ? <SectionTitle>{`Rede local: ${currentTerritory().name}`}</SectionTitle> : null}
      {/* Serviços do território (backend/public/territorios.json, issue #119). */}
      {localServices().map((s) => (
        <CallButton key={s.phone} testID={`guide-call-${s.phone}`} number={s.phone} label={`${s.name}: ligar ${s.phone}`} message={`O discador abre com ${s.name}.`} />
      ))}

      <SectionTitle>Passo a passo</SectionTitle>
      {HOW_TO_HELP_STEPS.map((s, i) => (
        <Step key={s.title} index={i + 1} title={s.title} detail={s.detail} />
      ))}

      <SectionTitle>Nunca</SectionTitle>
      <Body muted>{HOW_TO_HELP_DONTS.map((d) => `• ${d}`).join("\n")}</Body>

      <ActionButton
        testID="guide-print"
        label="Versão para imprimir"
        accessibilityHint="Abre no navegador uma página para imprimir e deixar perto do caixa"
        onPress={() => void Linking.openURL(`${API_URL}${PRINTABLE_PATH}`).catch(() => undefined)}
      />
      <Body muted>{HOW_TO_HELP_REVIEW_NOTE}</Body>
    </>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  number: { width: 32, height: 32, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  numberText: { fontSize: 16, fontWeight: "800" },
  stepText: { flex: 1, gap: 2 },
  stepTitle: { fontSize: 17, fontWeight: "700" },
  stepDetail: { fontSize: 16, lineHeight: 22 },
});
