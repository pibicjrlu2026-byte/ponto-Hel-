import { TextLink } from "@/shared/ui/TextLink";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatDocument } from "@/features/auth/domain/documentId";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ADHESION, NOTES_MAX_LENGTH, SHOP_TYPES, STAFF, WOMEN_ON_STAFF } from "@/features/fieldwork/domain/visit";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmationPanel } from "@/shared/ui/ConfirmationPanel";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { Body, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { SchedulePicker } from "@/shared/ui/SchedulePicker";
import { SelectField } from "@/shared/ui/SelectField";
import { spacing, usePalette } from "@/shared/ui/theme";
import { registrationSummary } from "../domain/registry";
import { useRegistrationForm } from "../hooks/useRegistrationForm";
import { OwnerPicker } from "./OwnerPicker";

const TITLE = "Cadastrar ponto de acolhimento";

function Form({ admin, draftId }: { admin: boolean; draftId: string | null }) {
  const p = usePalette();
  const router = useRouter();
  const f = useRegistrationForm(draftId);
  const [confirm, setConfirm] = useState(false);
  const { form, setField } = f;
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (f.outcome) {
    return (
      <ConfirmationPanel
        testID="cadastro-concluido"
        title={f.outcome.kind === "sent" ? "Cadastro enviado" : "Guardado neste aparelho"}
        message={f.outcome.kind === "sent" ? `${f.outcome.name} já está na lista, aguardando a validação da administração.` : `Sem conexão agora. ${f.outcome.name} será enviado quando a internet voltar e o app estiver aberto.`}
      >
        {f.outcome.note ? <Body muted>{f.outcome.note}</Body> : null}
        <ActionButton label="Voltar para a lista" variant="primary" onPress={leave} />
        <ActionButton testID="cadastrar-outro" label="Cadastrar outro ponto" onPress={f.restart} />
      </ConfirmationPanel>
    );
  }

  return (
    <>
      {f.resumed ? (
        <>
          <Body>Este é o cadastro que você começou e não enviou.</Body>
          <TextLink testID="cadastro-do-zero" label="Começar do zero" onPress={f.restart} />
        </>
      ) : null}
      <SectionTitle>Identificação</SectionTitle>
      <Field testID="cadastro-nome" label="Nome do ponto" value={form.name} onChangeText={setField("name")} maxLength={80} />
      <SelectField testID="tipo-comercio" label="Tipo de comércio" options={SHOP_TYPES} value={form.shopType} onChange={setField("shopType")} />
      <Field label="CNPJ (opcional)" value={form.cnpj} onChangeText={(v) => setField("cnpj")(formatDocument(v, ["cnpj"]))} keyboardType="number-pad" maxLength={18} />

      <SectionTitle>Endereço</SectionTitle>
      <Field label="CEP (opcional)" value={form.postalCode} onChangeText={setField("postalCode")} keyboardType="number-pad" maxLength={9} />
      <Field testID="cadastro-rua" label="Rua" value={form.street} onChangeText={setField("street")} maxLength={70} />
      <View style={styles.pair}>
        <View style={styles.small}><Field label="Número" value={form.number} onChangeText={setField("number")} maxLength={10} /></View>
        <View style={styles.grow}><Field testID="cadastro-bairro" label="Bairro" value={form.district} onChangeText={setField("district")} maxLength={40} /></View>
      </View>
      <View style={styles.pair}>
        <View style={styles.grow}><Field label="Cidade" value={form.city} onChangeText={setField("city")} maxLength={40} /></View>
        <View style={styles.small}><Field label="UF" value={form.state} onChangeText={(v) => setField("state")(v.toUpperCase())} autoCapitalize="characters" maxLength={2} /></View>
      </View>
      <ActionButton testID="marcar-gps" label={f.position ? "Posição marcada. Marcar de novo" : "Usar minha localização atual (opcional)"} busy={f.locate.isRunning} busyLabel="Localizando…" onPress={() => void f.locate.trigger()} />
      <Body muted>{f.position ? `Posição pelo GPS${f.position.accuracy !== null ? `, precisão de ${Math.round(f.position.accuracy)} m` : ""}.` : "Sem marcar, a posição no mapa vem do endereço."}</Body>

      <SectionTitle>Contato do ponto</SectionTitle>
      <Field label="Telefone (opcional)" value={form.phone} onChangeText={setField("phone")} keyboardType="phone-pad" maxLength={16} />
      <Field label="E-mail (opcional)" value={form.email} onChangeText={setField("email")} keyboardType="email-address" autoCapitalize="none" autoComplete="off" maxLength={120} />
      <Body muted>Com e-mail, o ponto recebe o convite para criar a conta.</Body>

      <SectionTitle>Horário de funcionamento</SectionTitle>
      <SchedulePicker value={form.schedule} onChange={setField("schedule")} />

      <SectionTitle>Equipe</SectionTitle>
      <SelectField testID="equipe" label="Pessoas na equipe" options={STAFF} value={form.staff} onChange={setField("staff")} />
      <SelectField testID="mulheres" label="Há mulheres na equipe?" options={WOMEN_ON_STAFF} value={form.womenOnStaff} onChange={setField("womenOnStaff")} />
      <SelectField testID="adesao" label="Potencial de adesão" options={ADHESION} value={form.adhesion} onChange={setField("adhesion")} />
      <Field label="Observações (opcional)" value={form.notes} onChangeText={setField("notes")} maxLength={NOTES_MAX_LENGTH} multiline />
      {admin ? <OwnerPicker owner={f.owner} onChange={f.setOwner} /> : null}

      <ErrorText>{f.error}</ErrorText>
      <ActionButton testID="revisar-cadastro" label="Revisar e cadastrar" variant="primary" onPress={() => f.check() && setConfirm(true)} />
      <ConfirmModal
        testID="confirmar-cadastro"
        visible={confirm}
        title="Confira antes de enviar"
        confirmLabel="Cadastrar ponto"
        busy={f.save.isRunning}
        busyLabel="Enviando…"
        onConfirm={() => void f.save.trigger().finally(() => setConfirm(false))}
        onCancel={() => setConfirm(false)}
      >
        <View style={styles.summary}>
          {registrationSummary(form, f.position, f.owner?.name ?? null).map((r) => (
            <View key={r.label} style={[styles.summaryRow, { borderBottomColor: p.divider }]}>
              <Text style={[styles.summaryLabel, { color: p.muted }]}>{r.label}</Text>
              <Text style={[styles.summaryValue, { color: p.text }]}>{r.value}</Text>
            </View>
          ))}
        </View>
      </ConfirmModal>
    </>
  );
}

/** Única tela de cadastro de ponto, para administração e pesquisadora. */
export function RegistrationScreen() {
  const { admin } = useAuth();
  const { status } = useResearcher();
  const { rascunho } = useLocalSearchParams<{ rascunho?: string }>();
  return (
    <Screen title={TITLE}>
      {admin || status === "researcher" ? <Form admin={admin} draftId={rascunho ?? null} /> : status === "loading" ? <SkeletonList rows={4} /> : <Body>Acesso restrito à equipe do projeto.</Body>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
  small: { width: 108 },
  summary: { gap: 0 },
  summaryRow: { flexDirection: "row", gap: spacing.sm, paddingVertical: spacing.xs + 2, borderBottomWidth: StyleSheet.hairlineWidth },
  summaryLabel: { width: 112, fontSize: 14, lineHeight: 20 },
  summaryValue: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: "600" },
});
