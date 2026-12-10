import { ShopInviteCard } from "@/features/fieldwork/components/ShopInviteCard";
import { CNPJ_MASK_LENGTH, maskCnpj } from "@/shared/format/cnpj";
import { maskPhone, PHONE_MASK_LENGTH } from "@/shared/format/phone";
import { normalizeSchedule, scheduleToHours } from "@/shared/schedule/weeklySchedule";
import { ActionButton } from "@/shared/ui/ActionButton";
import { MaskedField } from "@/shared/ui/MaskedField";
import { Body, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { decisionNote, describeLocation, FIELD_LIMITS, LOCKED_NOTE, STATUS_TEXT } from "../domain/pointForm";
import { usePartnerPoint } from "../hooks/usePartnerPoint";
import { SchedulePicker } from "./SchedulePicker";

/** Dados cadastrais do ponto; alertas, código, formação e equipe ficam no início (issue #150). */
const TITLE = "Dados do ponto";

export function PartnerPointForm() {
  const { load, retryLoad, point, editable, form, setField, setSchedule, coords, error, message, locate, locationFailure, save } = usePartnerPoint();

  if (load.status === "loading") {
    return (
      <Screen title={TITLE}>
        <Body muted>Carregando…</Body>
      </Screen>
    );
  }
  // Sem os dados do servidor não há formulário: salvar daqui criaria o ponto de novo (issue #178).
  if (load.status === "error") {
    return (
      <Screen title={TITLE}>
        <ErrorText>{load.message}</ErrorText>
        <ActionButton testID="point-retry" label="Tentar de novo" variant="primary" onPress={retryLoad} />
      </Screen>
    );
  }

  const hoursText = form.schedule.length ? scheduleToHours(normalizeSchedule(form.schedule)) : form.legacyHours;
  const note = decisionNote(point);

  return (
    <Screen title={TITLE}>
      {point ? <Body>{STATUS_TEXT[point.status]}</Body> : <Body muted>A equipe confere antes de mostrar no mapa.</Body>}
      {note ? <Body>{note}</Body> : null}
      {!editable ? <Body muted>{LOCKED_NOTE}</Body> : null}
      {/* Comércio mapeado pela equipe de campo (issue #113): o código preenche nome e atividade. */}
      {!point ? (
        <ShopInviteCard
          onClaimed={(i) => {
            if (i.shopName) setField("name")(i.shopName);
            if (i.activity) setField("activity")(i.activity);
          }}
        />
      ) : null}
      <Field testID="point-name" label="Nome" value={form.name} onChangeText={setField("name")} maxLength={FIELD_LIMITS.name} editable={editable} />
      <Field label="Atividade (ex.: padaria)" value={form.activity} onChangeText={setField("activity")} maxLength={FIELD_LIMITS.activity} editable={editable} />
      <Field label="Endereço" value={form.address} onChangeText={setField("address")} maxLength={FIELD_LIMITS.address} editable={editable} />
      <MaskedField
        testID="point-phone"
        label="Telefone do ponto (aparece no mapa público)"
        placeholder="(82) 99999-9999"
        value={form.phone}
        onChangeText={setField("phone")}
        mask={maskPhone}
        maskLength={PHONE_MASK_LENGTH}
        keyboardType="phone-pad"
        editable={editable}
      />

      <SectionTitle>Horário de funcionamento</SectionTitle>
      {editable ? (
        <>
          {!form.schedule.length && form.legacyHours ? <Body muted>{`Horário atual: ${form.legacyHours}. Para trocar, escolha os dias abaixo.`}</Body> : null}
          <SchedulePicker value={form.schedule} onChange={setSchedule} />
        </>
      ) : (
        <Body>{hoursText || "Não informado."}</Body>
      )}

      <SectionTitle>CNPJ e localização</SectionTitle>
      <MaskedField testID="point-cnpj" label="CNPJ (se tiver)" placeholder="00.000.000/0000-00" value={form.cnpj} onChangeText={setField("cnpj")} mask={maskCnpj} maskLength={CNPJ_MASK_LENGTH} />
      <Body muted>{describeLocation(coords)}</Body>
      {editable ? (
        <ActionButton
          testID="point-locate"
          label={locationFailure ? "Tentar de novo" : "Usar minha localização atual"}
          busy={locate.isRunning}
          busyLabel="Localizando…"
          onPress={() => void locate.trigger()}
        />
      ) : null}
      <ErrorText>{error}</ErrorText>
      {message ? <Body muted>{message}</Body> : null}
      <ActionButton
        testID="point-save"
        label={editable ? "Salvar" : "Salvar CNPJ"}
        busy={save.isRunning}
        busyLabel="Salvando…"
        variant="primary"
        onPress={() => void save.trigger()}
      />
    </Screen>
  );
}
