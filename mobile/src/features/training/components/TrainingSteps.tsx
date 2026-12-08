import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, SectionTitle } from "@/shared/ui/Screen";
import { spacing, usePalette } from "@/shared/ui/theme";
import type { Answers, TrainingModule, TrainingQuestion } from "../domain/types";

export function ProgressLabel({ text }: { text: string }) {
  const palette = usePalette();
  return <Text style={[styles.progress, { color: palette.muted }]}>{text}</Text>;
}

export function ModuleIntro({ module, onNext }: { module: TrainingModule; onNext: () => void }) {
  return (
    <>
      <SectionTitle>{module.title}</SectionTitle>
      <Body>{module.summary}</Body>
      <ActionButton testID="training-next" label="Começar o módulo" variant="primary" onPress={onNext} />
    </>
  );
}

export function ModuleContent({ module, onNext }: { module: TrainingModule; onNext: () => void }) {
  return (
    <>
      <SectionTitle>{module.title}</SectionTitle>
      {module.content.map((paragraph, i) => (
        <Body key={i}>{paragraph}</Body>
      ))}
      <ActionButton testID="training-next" label="Ir para as perguntas" variant="primary" onPress={onNext} />
    </>
  );
}

function Question({ question, chosen, onChoose }: { question: TrainingQuestion; chosen: number | undefined; onChoose: (option: number) => void }) {
  const palette = usePalette();
  return (
    <View style={styles.question}>
      <Text accessibilityRole="header" style={[styles.prompt, { color: palette.text }]}>
        {question.prompt}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={question.prompt} style={styles.options}>
        {question.options.map((option, i) => (
          <ActionButton
            key={i}
            testID={`training-option-${question.id}-${i}`}
            label={option}
            accessibilityRole="radio"
            selected={chosen === i}
            onPress={() => onChoose(i)}
          />
        ))}
      </View>
    </View>
  );
}

type QuestionsProps = {
  module: TrainingModule;
  answers: Answers;
  onChoose: (questionId: string, option: number) => void;
  canAdvance: boolean;
  last: boolean;
  submitting: boolean;
  onNext: () => void;
  onSubmit: () => void;
};

export function ModuleQuestions({ module, answers, onChoose, canAdvance, last, submitting, onNext, onSubmit }: QuestionsProps) {
  return (
    <>
      <SectionTitle>{module.title}: perguntas</SectionTitle>
      {module.questions.map((q) => (
        <Question key={q.id} question={q} chosen={answers[module.id]?.[q.id]} onChoose={(i) => onChoose(q.id, i)} />
      ))}
      {!canAdvance ? <Body muted>Responda todas as perguntas para continuar.</Body> : null}
      {last ? (
        <ActionButton
          testID="training-submit"
          label="Enviar respostas"
          busy={submitting}
          busyLabel="Enviando…"
          variant="primary"
          disabled={!canAdvance}
          onPress={onSubmit}
        />
      ) : (
        <ActionButton testID="training-next" label="Próximo módulo" variant="primary" disabled={!canAdvance} onPress={onNext} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  progress: { fontSize: 15, fontWeight: "600" },
  question: { gap: spacing.sm, marginTop: spacing.sm },
  prompt: { fontSize: 17, fontWeight: "600", lineHeight: 24 },
  options: { gap: spacing.sm },
});
