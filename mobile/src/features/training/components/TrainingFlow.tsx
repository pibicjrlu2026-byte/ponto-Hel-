import { Stack, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { useAndroidBack } from "@/shared/hooks/useAndroidBack";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { ActionButton } from "@/shared/ui/ActionButton";
import { confirmDialog } from "@/shared/ui/confirm";
import { ErrorText } from "@/shared/ui/Screen";
import { Enter } from "@/shared/ui/motion";
import { ErrorState } from "@/shared/ui/StatePanel";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { earnedModules, phaseBadge, protocolTexts } from "../domain/badges";
import { firstTrySummary, hasProgress, isLastStep, moduleEndingHere, progressOf } from "../domain/flow";
import { itemText, protocolName } from "../domain/protocols";
import { statusCardText } from "../domain/statusText";
import type { ProtocolItem, TrainingStatus } from "../domain/types";
import { useTrainingFlow } from "../hooks/useTrainingFlow";
import { BottomBar, GameHeader, LessonCard, QuestionView } from "./GameParts";
import { PhaseBadgeRow } from "./PhaseBadgeRow";
import { ProtocolPicker, TrainingHistory } from "./ProtocolPicker";
import { TrainingBadge } from "./TrainingBadge";
import { TrainingResult } from "./TrainingResult";
import { TrainingSeal } from "./TrainingSeal";

const MINUTES_PER_MODULE = 1;

function Shell({ header, footer, children }: { header: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const p = usePalette();
  return (
    <SafeAreaView edges={["top", "bottom", "left", "right"]} style={[styles.safe, { backgroundColor: p.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      {header}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer}
    </SafeAreaView>
  );
}

function Chip({ text }: { text: string }) {
  const p = usePalette();
  return (
    <View style={[styles.chip, { backgroundColor: p.surface, borderColor: p.border }]}>
      <Text style={[styles.chipText, { color: p.text }]}>{text}</Text>
    </View>
  );
}

function Overview({ item, status, only }: { item: ProtocolItem; status: TrainingStatus; only: boolean }) {
  const { protocol, pending } = item;
  const p = usePalette();
  const questions = protocol.modules.reduce((n, m) => n + m.questions.length, 0);
  return (
    <View style={styles.overview}>
      <TrainingSeal size={150} title={protocolTexts(protocol).sealTitle} locked={pending} />
      <Text accessibilityRole="header" style={[styles.hero, { color: p.text }]}>
        {protocolName(item)}
      </Text>
      {pending && only ? <Text style={[styles.sub, styles.strong, { color: p.warning }]}>{statusCardText(status).title}</Text> : null}
      {!pending ? <TrainingBadge label={itemText(item)} /> : <Text style={[styles.sub, { color: p.muted }]}>Conquiste um emblema por fase e o selo do seu ponto.</Text>}
      <PhaseBadgeRow modules={protocol.modules} earned={protocol.modules.map(() => !pending)} />
      {pending && item.completed ? <Text style={[styles.sub, { color: p.text }]}>{itemText(item)}</Text> : null}
      <View style={styles.chips}>
        <Chip text={`${protocol.modules.length} fases`} />
        <Chip text={`${questions} perguntas`} />
        <Chip text={`~${protocol.modules.length * MINUTES_PER_MODULE + 1} min`} />
      </View>
      {protocol.reviewNote ? <Text style={[styles.note, { color: p.muted }]}>{protocol.reviewNote}</Text> : null}
    </View>
  );
}

function Message({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const p = usePalette();
  return (
    <Shell header={<GameHeader progress={null} xp={0} onClose={onClose} />}>
      <Text accessibilityRole="header" style={[styles.hero, { color: p.text }]}>
        Formação
      </Text>
      {children}
    </Shell>
  );
}

/** Formação do ponto de acolhimento em formato de jogo (rota /formacao e aba do início). `onExit`: dentro da aba não há tela para voltar. */
export function TrainingFlow({ onExit }: { onExit?: () => void } = {}) {
  const router = useRouter();
  const p = usePalette();
  const { user } = useAuth();
  const t = useTrainingFlow(undefined, user?.uid ?? null);
  const { viewState, protocol, item, items, history, status, flow, step, module, question } = t;
  const many = items.length > 1;
  const exit = () => {
    if (many && item) return t.backToList();
    t.abandon();
    if (onExit) onExit();
    else if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  /** Fechar no meio do jogo pergunta antes, para um toque sem querer não perder as respostas. */
  const close = () => {
    if (!hasProgress(flow)) return exit();
    void confirmDialog({
      title: "Sair da formação?",
      message: "As respostas desta rodada serão perdidas e você começa de novo depois.",
      confirmLabel: "Sair",
      cancelLabel: "Continuar",
    }).then((ok) => ok && exit());
  };
  // O voltar do Android faz o mesmo que o X.
  useAndroidBack(() => {
    if (!hasProgress(flow) && !(many && item)) return false;
    close();
    return true;
  });

  if (viewState.status === "loading") {
    return (
      <Message onClose={close}>
        <SkeletonList />
      </Message>
    );
  }
  if (viewState.status === "error") {
    return (
      <Message onClose={close}>
        <ErrorState title={viewState.message} onRetry={() => void t.reload()} />
      </Message>
    );
  }
  if (!status || items.length === 0) {
    return (
      <Message onClose={close}>
        <Text style={[styles.sub, { color: p.muted }]}>{!status ? "Cadastre seu ponto para fazer a formação." : "A formação ainda não foi publicada."}</Text>
      </Message>
    );
  }

  if (!item || !protocol) {
    return (
      <Shell header={<GameHeader progress={null} xp={0} onClose={close} />}>
        <ProtocolPicker items={items} status={status} onOpen={t.open} />
        <TrainingHistory history={history} />
      </Shell>
    );
  }

  if (flow.phase === "overview") {
    return (
      <Shell
        header={<GameHeader progress={null} xp={0} onClose={close} />}
        footer={
          <View style={[styles.bar, { borderTopColor: p.border }]}>
            <ActionButton testID="training-start" label="Começar" variant="primary" onPress={t.start} />
          </View>
        }
      >
        {t.notice ? <Text style={{ color: p.muted }}>{t.notice}</Text> : null}
        <Overview item={item} status={status} only={!many} />
        {many ? null : <TrainingHistory history={history} />}
      </Shell>
    );
  }

  if (flow.phase === "result" && flow.result) {
    return (
      <Shell header={<GameHeader progress={1} xp={flow.xp} onClose={close} />}>
        <TrainingResult
          protocol={protocol}
          result={flow.result}
          xp={flow.xp}
          bestStreak={flow.bestStreak}
          firstTry={firstTrySummary(flow, flow.result)}
          earned={earnedModules(flow, protocol.modules.length)}
          onRetry={t.retry}
          onDone={close}
        />
      </Shell>
    );
  }

  const rightAnswer = question && flow.feedback?.answer != null ? (question.options[flow.feedback.answer] ?? null) : null;
  const earned = step?.kind === "question" && flow.feedback && module && moduleEndingHere(protocol, flow) ? { icon: phaseBadge(module).icon, title: module.title } : null;
  return (
    <Shell
      header={<GameHeader progress={progressOf(flow)} xp={flow.xp} onClose={close} />}
      footer={
        <>
          <ErrorText>{t.error}</ErrorText>
          <BottomBar
            mode={step?.kind === "lesson" ? "lesson" : "question"}
            feedback={flow.feedback}
            streak={flow.streak}
            rightAnswer={rightAnswer}
            canCheck={flow.selected !== null}
            busy={t.checking || t.submitting}
            last={isLastStep(flow)}
            earned={earned}
            texts={protocolTexts(protocol)}
            onCheck={() => void t.check()}
            onNext={t.next}
          />
        </>
      }
    >
      <Enter key={flow.index} from="right">
        {step?.kind === "lesson" && module ? <LessonCard module={module} number={step.moduleIndex + 1} total={protocol.modules.length} /> : null}
        {step?.kind === "question" && question ? (
          <QuestionView question={question} retry={step.retry} selected={flow.selected} feedback={flow.feedback} onChoose={t.choose} />
        ) : null}
      </Enter>
    </Shell>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  overview: { alignItems: "center", gap: spacing.md, paddingTop: spacing.md },
  hero: { fontSize: 30, fontWeight: "800", textAlign: "center" },
  strong: { fontWeight: "800" },
  sub: { fontSize: 17, textAlign: "center", lineHeight: 24 },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.xs },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  chipText: { fontSize: 15, fontWeight: "700" },
  note: { fontSize: 14, textAlign: "center", lineHeight: 20, marginTop: spacing.sm },
  bar: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
