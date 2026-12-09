import { ShopInviteCard } from "@/features/fieldwork/components/ShopInviteCard";
import { HowToHelpLink } from "@/features/guide/components/HowToHelpLink";
import { SafetyCodeCard } from "@/features/safetyCode/components/SafetyCodeCard";
import { TeamPanel } from "@/features/team/components/TeamPanel";
import { TrainingStatusCard } from "@/features/training/components/TrainingStatusCard";
import { ActionButton } from "@/shared/ui/ActionButton";
import { Body, ErrorText, Field, Screen } from "@/shared/ui/Screen";
import { canEditPublicData, decisionNote, describeLocation, HOURS_MAX_LENGTH, STATUS_TEXT } from "../domain/pointForm";
import { usePartnerPoint } from "../hooks/usePartnerPoint";

const TITLE = "Meu estabelecimento";

export function PartnerPointForm() {
  const { uid, loaded, point, form, setField, coords, error, message, locate, save } = usePartnerPoint();

  if (!loaded) {
    return (
      <Screen title={TITLE}>
        <Body muted>Carregando…</Body>
      </Screen>
    );
  }
  const editable = canEditPublicData(point);

  return (
    <Screen title={TITLE}>
      {point ? <Body>{STATUS_TEXT[point.status]}</Body> : <Body muted>A equipe confere antes de mostrar no mapa.</Body>}
      {decisionNote(point) ? <Body>{decisionNote(point)}</Body> : null}
      {point ? <TrainingStatusCard /> : null}
      {/* Comércio mapeado pela equipe de campo (issue #113): o código preenche nome e atividade. */}
      {!point ? (
        <ShopInviteCard
          onClaimed={(i) => {
            if (i.shopName) setField("name")(i.shopName);
            if (i.activity) setField("activity")(i.activity);
          }}
        />
      ) : null}
      {point?.status === "liberado" && uid ? <SafetyCodeCard pointId={uid} audience="ponto" /> : null}
      {point ? <HowToHelpLink /> : null}
      <Field label="Nome" value={form.name} onChangeText={setField("name")} editable={editable} />
      <Field label="Atividade (ex.: padaria)" value={form.activity} onChangeText={setField("activity")} editable={editable} />
      <Field label="Endereço" value={form.address} onChangeText={setField("address")} editable={editable} />
      <Field
        label="Telefone do ponto (aparece no mapa público)"
        value={form.phone}
        onChangeText={setField("phone")}
        keyboardType="phone-pad"
        editable={editable}
      />
      <Field
        label="Horário de funcionamento (ex.: seg a sáb, 7h às 20h)"
        value={form.hours}
        onChangeText={setField("hours")}
        maxLength={HOURS_MAX_LENGTH}
        editable={editable}
      />
      <Field label="CNPJ" value={form.cnpj} onChangeText={setField("cnpj")} keyboardType="number-pad" />
      <Body muted>{describeLocation(coords)}</Body>
      {editable && (
        <ActionButton label="Usar minha localização atual" busy={locate.isRunning} busyLabel="Localizando…" onPress={() => void locate.trigger()} />
      )}
      <ErrorText>{error}</ErrorText>
      {message ? <Body muted>{message}</Body> : null}
      <ActionButton label="Salvar" busy={save.isRunning} busyLabel="Salvando…" variant="primary" onPress={() => void save.trigger()} />
      {point ? <TeamPanel pointName={point.name} /> : null}
    </Screen>
  );
}
