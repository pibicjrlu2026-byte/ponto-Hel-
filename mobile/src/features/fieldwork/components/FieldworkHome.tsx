import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, Card, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { useFieldVisits } from "../hooks/useFieldVisits";
import { useResearcher } from "../hooks/useResearcher";
import { canValidate } from "../domain/visit";
import { MappedShopCard } from "./MappedShopCard";

const TITLE = "Coleta em campo";

function RequestAccess({ r }: { r: ReturnType<typeof useResearcher> }) {
  const [school, setSchool] = useState("");
  const [code, setCode] = useState("");
  if (!r.canRequest) return <Body muted>A coleta em campo é feita por estudantes da equipe do projeto.</Body>;
  return (
    <>
      <Body>Acessar como pesquisadora: digite o código que a coordenação passou. Sua conta vira da equipe do projeto: o início passa a ser o painel da equipe e o disfarce de calculadora é desligado neste celular.</Body>
      <Field label="Código da equipe" value={code} onChangeText={setCode} maxLength={40} autoCapitalize="characters" autoCorrect={false} testID="codigo-pesquisadora" />
      <ErrorText>{r.error}</ErrorText>
      <ActionButton testID="entrar-equipe" label="Virar pesquisadora" variant="primary" disabled={code.trim().length < 8} busy={r.redeem.isRunning} busyLabel="Conferindo…" onPress={() => void r.redeem.trigger(code)} />
      <SectionTitle>Sem código?</SectionTitle>
      <Body muted>Peça acesso; um admin do projeto libera.</Body>
      <Field label="Escola (opcional)" value={school} onChangeText={setSchool} maxLength={80} />
      <ActionButton label="Pedir acesso" busy={r.request.isRunning} busyLabel="Enviando…" onPress={() => void r.request.trigger(school)} />
    </>
  );
}

function Dashboard() {
  const router = useRouter();
  const v = useFieldVisits();
  const uid = v.uid ?? "";
  const toValidate = v.shops.filter((s) => canValidate(s, uid));
  const others = v.shops.filter((s) => !canValidate(s, uid));

  return (
    <>
      <ActionButton label="Registrar visita" variant="primary" onPress={() => router.push("/coleta/nova")} />
      {v.queued.length > 0 ? (
        <Card highlighted>
          <Body>
            {v.queued.length === 1 ? "1 visita salva no aparelho" : `${v.queued.length} visitas salvas no aparelho`}, esperando internet.
          </Body>
          <ActionButton label="Enviar agora" busy={v.syncing} busyLabel="Enviando…" onPress={() => void v.refresh()} />
        </Card>
      ) : null}
      <ErrorText>{v.error}</ErrorText>
      {v.notice ? <Body muted>{v.notice}</Body> : null}

      <SectionTitle>Para validar</SectionTitle>
      {v.loaded && toValidate.length === 0 ? <Body muted>Nada para validar agora.</Body> : null}
      {toValidate.map((s) => (
        <MappedShopCard key={s.id} shop={s} uid={uid} stage={v.stages[s.id]} onValidate={(ok) => v.validate(s, ok)} onInvite={() => v.invite(s)} onEmailInvite={() => v.emailInvite(s)} />
      ))}

      <SectionTitle>Registros</SectionTitle>
      {!v.loaded ? <Body muted>Carregando…</Body> : null}
      {v.loaded && others.length === 0 ? <Body muted>Nenhum registro ainda.</Body> : null}
      {others.map((s) => (
        <MappedShopCard key={s.id} shop={s} uid={uid} stage={v.stages[s.id]} onValidate={(ok) => v.validate(s, ok)} onInvite={() => v.invite(s)} onEmailInvite={() => v.emailInvite(s)} />
      ))}
    </>
  );
}

/** Entrada da coleta: pedido de acesso ou painel da pesquisadora. Nada daqui vai para o mapa público. */
export function FieldworkHome() {
  const r = useResearcher();
  const router = useRouter();
  const before = useRef(r.status);
  // Acabou de entrar com o código: vira equipe e vai para o início da pesquisadora (sem disfarce).
  useEffect(() => {
    if (r.status === "researcher" && (before.current === "none" || before.current === "requested")) router.dismissTo("/");
    before.current = r.status;
  }, [r.status, router]);
  return (
    <Screen title={TITLE}>
      {r.status === "loading" ? <Body muted>Carregando…</Body> : null}
      {r.status === "requested" ? <Body>Pedido enviado. Se você já tem um código de pesquisadora, resgate-o aqui.</Body> : null}
      {r.status === "none" || r.status === "requested" ? <RequestAccess r={r} /> : null}
      {r.status === "researcher" ? <Dashboard /> : null}
    </Screen>
  );
}
