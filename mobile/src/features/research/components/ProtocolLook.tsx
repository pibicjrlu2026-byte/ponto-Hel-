import { Pressable, StyleSheet, Text, View } from "react-native";
import { HeloBadge } from "@/features/training/components/HeloBadge";
import { TrainingSeal } from "@/features/training/components/TrainingSeal";
import type { ModuleBadge, ProtocolTexts } from "@/features/training/domain/badges";
import { BADGE_CHOICES, MAX_MOTTO, suggestBadge, TEXT_FIELDS, textsProblem } from "@/features/training/domain/suggestions";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Pop, webTransition } from "@/shared/ui/motion";
import { noSelect } from "@/shared/ui/noSelect";
import { Body, Card, Field } from "@/shared/ui/Screen";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import type { DraftModule } from "../domain/protocolDraft";

/** Emblema do módulo: recomendação pronta, escolha do desenho e a frase. */
export function BadgeEditor({ module, others, onChange }: { module: DraftModule; others: DraftModule[]; onChange: (badge: ModuleBadge) => void }) {
  const p = usePalette();
  const used = others.flatMap((m) => (m.badge ? [m.badge.icon] : []));
  const suggestion = suggestBadge(module, used);
  const badge = module.badge ?? suggestion;
  const same = badge.icon === suggestion.icon && badge.motto === suggestion.motto;
  return (
    <Card raised>
      <View style={styles.head}>
        <Pop key={badge.icon}>
          <HeloBadge icon={badge.icon} size={72} label={`Emblema do módulo ${module.title}`} />
        </Pop>
        <View style={styles.grow}>
          <Text style={[styles.title, { color: p.text }]}>Emblema do módulo</Text>
          <Text style={[styles.motto, { color: p.muted }]}>{badge.motto || "Sem frase"}</Text>
        </View>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Desenho do emblema" style={styles.grid}>
        {BADGE_CHOICES.map((c) => {
          const on = c.icon === badge.icon;
          return (
            <Pressable
              key={c.icon}
              testID={`emblema-${c.icon}`}
              accessibilityRole="radio"
              accessibilityLabel={c.label}
              accessibilityState={{ checked: on }}
              // A frase acompanha o desenho enquanto for uma das recomendadas.
              onPress={() => onChange({ icon: c.icon, motto: !badge.motto || BADGE_CHOICES.some((o) => o.motto === badge.motto) ? c.motto : badge.motto })}
              style={({ pressed }) => [styles.choice, noSelect, webTransition("transform, background-color", 140), { borderColor: on ? p.primary : "transparent", backgroundColor: on ? p.primarySurface : "transparent", transform: [{ scale: pressed ? 0.92 : 1 }] }]}
            >
              <HeloBadge icon={c.icon} size={44} />
            </Pressable>
          );
        })}
      </View>
      <Field testID="emblema-frase" label="Frase do emblema" value={badge.motto} onChangeText={(motto) => onChange({ ...badge, motto })} maxLength={MAX_MOTTO} />
      <ActionButton testID="emblema-sugerir" label={same ? "Este é o recomendado" : "Usar o recomendado"} disabled={same} onPress={() => onChange(suggestion)} />
    </Card>
  );
}

/** Textos que o ponto lê durante e no fim da formação. */
export function TextsEditor({ texts, defaults, onChange }: { texts: ProtocolTexts; defaults: ProtocolTexts; onChange: (texts: ProtocolTexts) => void }) {
  const p = usePalette();
  const problem = textsProblem(texts);
  const same = TEXT_FIELDS.every((f) => texts[f.key] === defaults[f.key]);
  return (
    <Card raised>
      <View style={styles.seal}>
        <TrainingSeal size={104} title={texts.sealTitle} />
        <Text style={[styles.title, { color: p.text }]}>{texts.sealTitle}</Text>
        <Text style={[styles.motto, { color: p.muted }]}>{texts.sealMotto}</Text>
      </View>
      {TEXT_FIELDS.map((f) => (
        <Field key={f.key} testID={`texto-${f.key}`} label={f.label} value={texts[f.key]} onChangeText={(value) => onChange({ ...texts, [f.key]: value })} maxLength={f.max} multiline={f.max > 100} />
      ))}
      {problem ? <Body muted>{problem}</Body> : null}
      <ActionButton testID="textos-sugerir" label={same ? "Estes são os recomendados" : "Usar os recomendados"} disabled={same} onPress={() => onChange(defaults)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  grow: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 17, fontWeight: "800" },
  motto: { fontSize: 15, fontStyle: "italic", lineHeight: 21 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  choice: { padding: 5, borderWidth: 2, borderRadius: radius.lg },
  seal: { alignItems: "center", gap: spacing.xs },
});
