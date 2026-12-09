import { useRouter } from "expo-router";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ActionButton } from "@/shared/ui/ActionButton";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, Card, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { LIKERT_HINT, LIKERT_OPTIONS, OPEN_ANSWER_MAX, PROFILE_LABEL, SUS_STATEMENTS } from "../domain/survey";
import { useUsabilitySurvey } from "../hooks/useUsabilitySurvey";

/** Questionário de usabilidade (issue #117): opcional, anônimo, uns 2 minutos. */
export function UsabilitySurveyScreen() {
  const router = useRouter();
  const { verified } = useAuth();
  const s = useUsabilitySurvey();

  if (!verified) {
    return (
      <Screen title="Avaliar o app">
        <Body>Entre na sua conta para responder.</Body>
      </Screen>
    );
  }
  if (s.sent) {
    return (
      <Screen title="Obrigada!">
        <Body>Sua resposta foi enviada sem o seu nome. Ela ajuda a melhorar o Ponto Helô.</Body>
        <ActionButton label="Voltar" variant="primary" onPress={() => router.back()} />
      </Screen>
    );
  }
  return (
    <Screen title="Avaliar o app">
      <Body>Pesquisa da fase de testes. É opcional e anônima: guardamos só o seu perfil, a versão do app e as respostas, nunca o nome ou a conta.</Body>

      {s.profiles.length > 1 ? (
        <>
          <SectionTitle>Como você usa o app?</SectionTitle>
          <OptionGroup direction="column" options={s.profiles.map((p) => ({ value: p, label: PROFILE_LABEL[p] }))} value={s.profile} onChange={s.setProfile} />
        </>
      ) : null}

      <SectionTitle>De 1 a 5</SectionTitle>
      <Body muted>{LIKERT_HINT}</Body>
      {SUS_STATEMENTS.map((statement, i) => (
        <Card key={statement}>
          <Body>{`${i + 1}. ${statement}`}</Body>
          <OptionGroup options={LIKERT_OPTIONS} value={s.answers[i] ?? null} onChange={(v) => s.answer(i, v)} />
        </Card>
      ))}

      <SectionTitle>Se quiser, conte mais</SectionTitle>
      <Field label="O que você mais gostou? (opcional)" value={s.liked} onChangeText={s.setLiked} maxLength={OPEN_ANSWER_MAX} multiline />
      <Field label="O que podemos melhorar? (opcional)" value={s.improve} onChangeText={s.setImprove} maxLength={OPEN_ANSWER_MAX} multiline />
      <Body muted>Não escreva nomes, telefones ou endereços.</Body>

      <ErrorText>{s.error}</ErrorText>
      <ActionButton testID="pesquisa-enviar" label="Enviar respostas" variant="primary" busy={s.submit.isRunning} busyLabel="Enviando…" onPress={() => void s.submit.trigger()} />
      <ActionButton
        label="Não quero responder"
        onPress={() => {
          void s.dismiss();
          router.back();
        }}
      />
    </Screen>
  );
}
