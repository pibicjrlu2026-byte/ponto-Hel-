import { IncomingAlertsList } from "@/features/alerts/components/IncomingAlertsList";
import { HowToHelpLink } from "@/features/guide/components/HowToHelpLink";
import { INVITE_CODE_LENGTH } from "@/features/contacts/domain/invite";
import { SafetyCodeCard } from "@/features/safetyCode/components/SafetyCodeCard";
import { TrainingStatusCard } from "@/features/training/components/TrainingStatusCard";
import { useTrainingStatus } from "@/features/training/hooks/useTrainingStatus";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import type { Membership } from "../domain/team";
import { useMembership } from "../hooks/useMembership";

/**
 * Início de quem é da equipe, igual ao do ponto (issue #150): alertas ao vivo,
 * código de segurança e a própria formação, sem precisar de outro toque.
 */
function MemberHome({ membership }: { membership: Membership }) {
  const training = useTrainingStatus();
  const trainingFirst = training.card?.first ?? false;
  return (
    <>
      <Card highlighted>
        <Body>Você faz parte da equipe de {membership.pointName}.</Body>
        <Body muted>Os alertas do ponto chegam no seu celular.</Body>
      </Card>
      {trainingFirst ? <TrainingStatusCard {...training} /> : null}
      <SectionTitle>Alertas</SectionTitle>
      <IncomingAlertsList />
      <SafetyCodeCard pointId={membership.pointUid} audience="ponto" unavailableText="Não deu para mostrar o código agora. Confira a internet ou peça à responsável pelo ponto." />
      <HowToHelpLink />
      {!trainingFirst ? (
        <>
          <SectionTitle>Minha formação</SectionTitle>
          <TrainingStatusCard {...training} />
        </>
      ) : null}
    </>
  );
}

/** Para quem trabalha num ponto: entrar com o código, ver alertas, fazer a formação ou sair (issues #111 e #150). */
export function StaffPanel() {
  const m = useMembership();
  if (!m.ready) return <Body>Entre na sua conta.</Body>;
  if (m.state.status === "loading") return <Body muted>Carregando…</Body>;

  return (
    <>
      {m.state.status === "member" ? (
        <>
          <MemberHome membership={m.state.membership} />
          <ActionButton label="Sair da equipe" variant="danger" busy={m.leave.isRunning} busyLabel="Saindo…" onPress={() => void m.leave.trigger()} />
        </>
      ) : (
        <>
          <Body>Trabalha num ponto de acolhimento? Peça o código para a responsável.</Body>
          <SectionTitle>Entrar na equipe</SectionTitle>
          <Field label="Código do convite" value={m.codeInput} onChangeText={m.setCodeInput} autoCapitalize="characters" maxLength={INVITE_CODE_LENGTH} />
          <ActionButton testID="staff-join" label="Entrar na equipe" variant="primary" busy={m.join.isRunning} busyLabel="Conferindo…" onPress={() => void m.join.trigger()} />
        </>
      )}
      <ErrorText>{m.error}</ErrorText>
      {m.message ? <Body muted>{m.message}</Body> : null}
    </>
  );
}
