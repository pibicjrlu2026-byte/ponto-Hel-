import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { ADHESION, HOURS, NOTES_MAX_LENGTH, SHOP_TYPES, STAFF, WOMEN_ON_STAFF, type Position } from "../domain/visit";
import { useResearcher } from "../hooks/useResearcher";
import { useVisitForm } from "../hooks/useVisitForm";
import { useState } from "react";

const TITLE = "Nova visita";
const COORD_DECIMALS = 5;

function describePosition(p: Position | null): string {
  if (!p) return "Sem GPS — você pode informar o endereço abaixo.";
  const where = `${p.latitude.toFixed(COORD_DECIMALS)}, ${p.longitude.toFixed(COORD_DECIMALS)}`;
  return p.accuracy !== null ? `Posição marcada (${where}), precisão de ${Math.round(p.accuracy)} m.` : `Posição marcada (${where}).`;
}

function VisitForm() {
  const f = useVisitForm();
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Body muted>Funciona sem internet. Não anote nome, CPF nem telefone pessoal de quem atende.</Body>

      <SectionTitle>Localização</SectionTitle>
      <Body muted>{describePosition(f.position)}</Body>
      <ActionButton label="Marcar posição pelo GPS (opcional)" busy={f.locate.isRunning} busyLabel="Localizando…" onPress={() => void f.locate.trigger()} />

      <SectionTitle>Comércio</SectionTitle>
      <Field label="Nome do comércio (opcional)" value={f.form.shopName} onChangeText={f.setField("shopName")} maxLength={80} />
      <Body>Tipo de comércio</Body>
      <OptionGroup options={SHOP_TYPES} value={f.form.shopType} onChange={f.setField("shopType")} direction="column" />
      <Field label="Endereço ou referência (opcional)" value={f.form.address} onChangeText={f.setField("address")} maxLength={160} />
      <Field label="CEP (opcional)" value={f.form.postalCode} onChangeText={f.setField("postalCode")} keyboardType="number-pad" maxLength={9} />
      <Field label="Rua (opcional)" value={f.form.street} onChangeText={f.setField("street")} maxLength={120} />
      <Field label="Número (opcional)" value={f.form.number} onChangeText={f.setField("number")} maxLength={20} />
      <Field label="Bairro (opcional)" value={f.form.neighborhood} onChangeText={f.setField("neighborhood")} maxLength={80} />
      <Field
        label="E-mail do comércio (opcional)"
        value={f.form.shopEmail}
        onChangeText={f.setField("shopEmail")}
        maxLength={120}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="off"
      />
      <Body muted>Com e-mail, o comércio recebe o código de convite e os passos: criar a conta, confirmar o e-mail e fazer a formação.</Body>

      <SectionTitle>Perfil</SectionTitle>
      <Body>Horário de funcionamento</Body>
      <OptionGroup options={HOURS} value={f.form.hours} onChange={f.setField("hours")} />
      <Body>Quantas pessoas trabalham lá</Body>
      <OptionGroup options={STAFF} value={f.form.staff} onChange={f.setField("staff")} />
      <Body>Há mulheres na equipe?</Body>
      <OptionGroup options={WOMEN_ON_STAFF} value={f.form.womenOnStaff} onChange={f.setField("womenOnStaff")} />

      <SectionTitle>Potencial de adesão</SectionTitle>
      <Body muted>Quanto o comércio se interessou em ser Ponto de Acolhimento.</Body>
      <OptionGroup options={ADHESION} value={f.form.adhesion} onChange={f.setField("adhesion")} direction="column" />

      <Field
        label="Observações (opcional)"
        value={f.form.notes}
        onChangeText={f.setField("notes")}
        maxLength={NOTES_MAX_LENGTH}
        multiline
      />
      <ErrorText>{f.error}</ErrorText>
      {f.message ? <Body>{f.message}</Body> : null}
      <ActionButton label="Salvar visita" variant="primary" busy={f.save.isRunning} busyLabel="Salvando…" onPress={() => setConfirm(true)} />
      <ConfirmModal
        testID="confirmar-visita"
        visible={confirm}
        title="Salvar esta visita?"
        message={`${f.form.shopName || "Ponto sem nome"}. Os dados serão enviados para a auditoria e poderão ser revisados pela equipe.`}
        confirmLabel="Salvar visita"
        busy={f.save.isRunning}
        busyLabel="Salvando…"
        onConfirm={() => void f.save.trigger().finally(() => setConfirm(false))}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}

export function VisitFormScreen() {
  const r = useResearcher();
  return (
    <Screen title={TITLE}>
      {r.status === "loading" ? <Body muted>Carregando…</Body> : r.status === "researcher" ? <VisitForm /> : <Body>Acesso restrito.</Body>}
    </Screen>
  );
}
