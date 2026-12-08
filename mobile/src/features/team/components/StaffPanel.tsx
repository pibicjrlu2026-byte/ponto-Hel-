import { useRouter } from "expo-router";
import { INVITE_CODE_LENGTH } from "@/features/contacts/domain/invite";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { useMembership } from "../hooks/useMembership";

/** Para quem trabalha num ponto: entrar com o código, ver alertas, fazer a formação ou sair (issue #111). */
export function StaffPanel() {
  const router = useRouter();
  const m = useMembership();
  if (!m.ready) return <Body>Entre na sua conta.</Body>;
  if (m.state.status === "loading") return <Body muted>Carregando…</Body>;

  return (
    <>
      {m.state.status === "member" ? (
        <>
          <Card highlighted>
            <Body>Você faz parte da equipe de {m.state.membership.pointName}.</Body>
            <Body muted>Os alertas do ponto chegam no seu celular.</Body>
          </Card>
          <ActionButton testID="staff-alerts" label="Alertas recebidos" variant="primary" onPress={() => router.push("/alertas")} />
          <ActionButton testID="staff-training" label="Fazer a minha formação" onPress={() => router.push("/formacao")} />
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
