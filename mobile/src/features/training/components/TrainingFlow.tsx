import { useRouter } from "expo-router";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Screen } from "@/shared/ui/Screen";
import { isLastModule, progressLabel } from "../domain/flow";
import { statusCardText } from "../domain/statusText";
import type { TrainingProtocol, TrainingStatus } from "../domain/types";
import { useTrainingFlow } from "../hooks/useTrainingFlow";
import { TrainingResult } from "./TrainingResult";
import { ModuleContent, ModuleIntro, ModuleQuestions, ProgressLabel } from "./TrainingSteps";
import { TrainingBadge } from "./TrainingBadge";

const TITLE = "Formação básica";

function Overview({ protocol, status, onStart }: { protocol: TrainingProtocol; status: TrainingStatus; onStart: () => void }) {
  const text = statusCardText(status);
  return (
    <>
      {text.tone === "ok" ? <TrainingBadge label={text.title} /> : <Body>{text.title}</Body>}
      <Body>
        São {protocol.modules.length} módulos curtos sobre como acolher uma mulher que chega pedindo ajuda. Cada um tem um texto e
        algumas perguntas. Leve o tempo que precisar.
      </Body>
      {protocol.reviewNote ? <Body muted>{protocol.reviewNote}</Body> : null}
      <ActionButton testID="training-start" label="Começar" variant="primary" onPress={onStart} />
    </>
  );
}

/** Formação passo a passo para o estabelecimento (rota /formacao). */
export function TrainingFlow() {
  const router = useRouter();
  const t = useTrainingFlow();
  const { viewState, protocol, status, flow, module } = t;

  if (viewState.status === "loading") {
    return (
      <Screen title={TITLE}>
        <Body muted>Carregando…</Body>
      </Screen>
    );
  }
  if (viewState.status === "error") {
    return (
      <Screen title={TITLE}>
        <ErrorText>{viewState.message}</ErrorText>
        <ActionButton label="Tentar de novo" onPress={() => void t.reload()} />
      </Screen>
    );
  }
  if (!status) {
    return (
      <Screen title={TITLE}>
        <Body>Cadastre seu estabelecimento em Meu estabelecimento antes de fazer a formação.</Body>
      </Screen>
    );
  }
  if (!protocol) {
    return (
      <Screen title={TITLE}>
        <Body>A formação básica ainda não foi publicada pela equipe.</Body>
      </Screen>
    );
  }

  // Remonta a tela a cada passo, para começar do topo.
  const stepKey = `${flow.phase}-${flow.moduleIndex}`;
  const inModule = module && (flow.phase === "intro" || flow.phase === "content" || flow.phase === "questions");

  return (
    <Screen key={stepKey} title={TITLE}>
      {t.notice ? <Body muted>{t.notice}</Body> : null}
      {flow.phase === "overview" ? <Overview protocol={protocol} status={status} onStart={t.start} /> : null}
      {inModule ? <ProgressLabel text={progressLabel(protocol, flow)} /> : null}
      {inModule && flow.phase === "intro" ? <ModuleIntro module={module} onNext={t.next} /> : null}
      {inModule && flow.phase === "content" ? <ModuleContent module={module} onNext={t.next} /> : null}
      {inModule && flow.phase === "questions" ? (
        <ModuleQuestions
          module={module}
          answers={flow.answers}
          onChoose={t.choose}
          canAdvance={t.canAdvance}
          last={isLastModule(protocol, flow)}
          submitting={t.submitting}
          onNext={t.next}
          onSubmit={() => void t.submit()}
        />
      ) : null}
      <ErrorText>{t.error}</ErrorText>
      {flow.phase === "result" && flow.result ? (
        <TrainingResult protocol={protocol} result={flow.result} onRetry={t.retry} onDone={() => router.back()} />
      ) : null}
    </Screen>
  );
}
