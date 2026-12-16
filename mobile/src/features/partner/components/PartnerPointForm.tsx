import type { ReactNode } from "react";
import { ShopInviteCard } from "@/features/fieldwork/components/ShopInviteCard";
import { CNPJ_MASK_LENGTH, maskCnpj } from "@/shared/format/cnpj";
import { maskPhone, PHONE_MASK_LENGTH } from "@/shared/format/phone";
import { normalizeSchedule, scheduleToHours } from "@/shared/schedule/weeklySchedule";
import { ErrorState } from "@/shared/ui/StatePanel";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { ActionButton } from "@/shared/ui/ActionButton";
import { MaskedField } from "@/shared/ui/MaskedField";
import { Body, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { decisionNote, describeLocation, DRAFT_STATUS_TEXT, EDIT_PENDING_TEXT, FIELD_LIMITS, LOCKED_NOTE, REVIEW_NOTE, STATUS_TEXT } from "../domain/pointForm";
import { usePartnerPoint } from "../hooks/usePartnerPoint";
import { SchedulePicker } from "@/shared/ui/SchedulePicker";

/** Dados do ponto, que são também os da conta: um nome só, editado aqui. */
const TITLE = "Dados do ponto";

/** `footer`: acesso e encerramento da conta, na mesma tela (conta e ponto são uma coisa só). */
export function PartnerPointForm({ footer }: { footer?: ReactNode } = {}) {
  const { load, retryLoad, point, editable, form, setField, setSchedule, coords, manualLatitude, manualLongitude, setManualCoordinate, error, message, locate, locationFailure, save } = usePartnerPoint();

  if (load.status === "loading") {
    return (
      <Screen title={TITLE}>
        <SkeletonList />
        {footer}
      </Screen>
    );
  }
  // Sem os dados do servidor não há formulário: salvar daqui criaria o ponto de novo (issue #178).
  if (load.status === "error") {
    return (
      <Screen title={TITLE}>
        <ErrorState testID="point" title={load.message} onRetry={retryLoad} />
        {footer}
      </Screen>
    );
  }

  const hoursText = form.schedule.length ? scheduleToHours(normalizeSchedule(form.schedule)) : form.legacyHours;
  const note = decisionNote(point);

  return (
    <Screen title={TITLE}>
      {point ? <Body>{point.status === "draft" ? DRAFT_STATUS_TEXT : STATUS_TEXT[point.status]}</Body> : <Body muted>A equipe confere antes de mostrar no mapa.</Body>}
      {point?.pendingEdit ? <Body>{EDIT_PENDING_TEXT}</Body> : null}
      {note ? <Body>{note}</Body> : null}
      {point?.status === "liberado" && !point.pendingEdit ? <Body muted>{REVIEW_NOTE}</Body> : null}
      {point ? <Body muted>{LOCKED_NOTE}</Body> : null}
      {/* Comércio mapeado pela equipe de campo (issue #113): o código preenche nome e atividade. */}
      {!point || point.status === "draft" ? (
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
      <SectionTitle>Quadro de funcionários</SectionTitle>
      <OptionGroup
        testID="point-employee-count"
        options={[
          { value: "1" as const, label: "1 pessoa" },
          { value: "2a5" as const, label: "2 a 5 pessoas" },
          { value: "6mais" as const, label: "6 ou mais pessoas" },
        ]}
        value={form.employeeCountRange || null}
        onChange={setField("employeeCountRange")}
        disabled={!editable}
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
      <MaskedField testID="point-cnpj" label="CNPJ (se tiver)" placeholder="00.000.000/0000-00" value={form.cnpj} onChangeText={setField("cnpj")} mask={maskCnpj} maskLength={CNPJ_MASK_LENGTH} editable={!point?.cnpj} />
      <Body muted>{describeLocation(coords)}</Body>
      {editable ? (
        <>
          <Field testID="point-latitude" label="Latitude (opcional)" value={manualLatitude} onChangeText={(v) => setManualCoordinate("latitude", v)} keyboardType="decimal-pad" />
          <Field testID="point-longitude" label="Longitude (opcional)" value={manualLongitude} onChangeText={(v) => setManualCoordinate("longitude", v)} keyboardType="decimal-pad" />
          <ActionButton testID="point-locate" label={locationFailure ? "Tentar de novo" : "Usar localização do aparelho"} busy={locate.isRunning} busyLabel="Localizando…" onPress={() => void locate.trigger()} />
        </>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {message ? <Body muted>{message}</Body> : null}
      <ActionButton
        testID="point-save"
        label={point?.status === "bloqueado" ? "Salvar e pedir nova análise" : point?.status === "liberado" ? "Enviar para revisão" : "Salvar dados"}
        busy={save.isRunning}
        busyLabel="Salvando…"
        variant="primary"
        onPress={() => void save.trigger()}
      />
      {footer}
    </Screen>
  );
}
