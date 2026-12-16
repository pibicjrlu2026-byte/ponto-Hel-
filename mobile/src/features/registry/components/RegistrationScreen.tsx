import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { formatDocument } from "@/features/auth/domain/documentId";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { ADHESION, NOTES_MAX_LENGTH, SHOP_TYPES, STAFF, WOMEN_ON_STAFF } from "@/features/fieldwork/domain/visit";
import { useResearcher } from "@/features/fieldwork/hooks/useResearcher";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmationPanel } from "@/shared/ui/ConfirmationPanel";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { Body, ErrorText, Field, Screen, SectionTitle } from "@/shared/ui/Screen";
import { SchedulePicker } from "@/shared/ui/SchedulePicker";
import { SelectField } from "@/shared/ui/SelectField";
import { spacing, usePalette } from "@/shared/ui/theme";
import { confirmDialog } from "@/shared/ui/confirm";
import { TextLink } from "@/shared/ui/TextLink";
import { Enter } from "@/shared/ui/motion";
import { useAndroidBack } from "@/shared/hooks/useAndroidBack";
import { REVIEW_STEP, STEPS } from "../domain/registrationSteps";
import { registrationSummary } from "../domain/registry";
import { useRegistrationForm } from "../hooks/useRegistrationForm";
import { AccessCard } from "./AccessCard";

const TITLE = "Cadastrar ponto de acolhimento";

type FormState = ReturnType<typeof useRegistrationForm>;

/** Em que etapa está e quantas faltam. */
function Progress({ step }: { step: number }) {
  const p = usePalette();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`Etapa ${step + 1} de ${STEPS.length}: ${STEPS[step]}`} style={styles.progress}>
      <View style={styles.bars}>
        {STEPS.map((name, i) => <View key={name} style={[styles.bar, { backgroundColor: i <= step ? p.primary : p.border }]} />)}
      </View>
      <Text style={[styles.count, { color: p.muted }]}>{`Etapa ${step + 1} de ${STEPS.length}`}</Text>
    </View>
  );
}

function StepFields({ f }: { f: FormState }) {
  const p = usePalette();
  const { form, setField } = f;
  switch (f.step) {
    case 0:
      return (
        <>
          <Field testID="cadastro-nome" label="Nome do ponto" value={form.name} onChangeText={setField("name")} maxLength={80} />
          <SelectField testID="tipo-comercio" label="Tipo de comércio" options={SHOP_TYPES} value={form.shopType} onChange={setField("shopType")} />
          <Field testID="cadastro-cnpj" label="CNPJ (opcional)" value={form.cnpj} onChangeText={(v) => setField("cnpj")(formatDocument(v, ["cnpj"]))} keyboardType="number-pad" maxLength={18} />
          <Body muted>Com o CNPJ, o ponto já recebe login e uma senha para o primeiro acesso. Sem ele, dá para gerar o acesso depois.</Body>
        </>
      );
    case 1:
      return (
        <>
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
          <ActionButton testID="marcar-gps" label={f.position ? "Localização marcada. Marcar de novo" : "Usar minha localização atual (opcional)"} busy={f.locate.isRunning} busyLabel="Localizando…" onPress={() => void f.locate.trigger()} />
          <Body muted>{f.position ? "Toque de novo se você mudou de lugar." : "Use só se você está no ponto. Sem marcar, a posição no mapa vem do endereço."}</Body>
        </>
      );
    case 2:
      return (
        <>
          <Field testID="cadastro-telefone" label="Telefone (opcional)" value={form.phone} onChangeText={setField("phone")} keyboardType="phone-pad" maxLength={16} />
          <Field label="E-mail (opcional)" value={form.email} onChangeText={setField("email")} keyboardType="email-address" autoCapitalize="none" autoComplete="off" maxLength={120} />
        </>
      );
    case 3:
      return <SchedulePicker value={form.schedule} onChange={setField("schedule")} />;
    case 4:
      return (
        <>
          <SelectField testID="equipe" label="Pessoas na equipe" options={STAFF} value={form.staff} onChange={setField("staff")} />
          <SelectField testID="mulheres" label="Há mulheres na equipe?" options={WOMEN_ON_STAFF} value={form.womenOnStaff} onChange={setField("womenOnStaff")} />
          <SelectField testID="adesao" label="Potencial de adesão" options={ADHESION} value={form.adhesion} onChange={setField("adhesion")} />
          <Field label="Observações (opcional)" value={form.notes} onChangeText={setField("notes")} maxLength={NOTES_MAX_LENGTH} multiline />
        </>
      );
    default:
      return (
        <View>
          {registrationSummary(form, f.position).map((r) => (
            <View key={r.label} style={[styles.summaryRow, { borderBottomColor: p.divider }]}>
              <Text style={[styles.summaryLabel, { color: p.muted }]}>{r.label}</Text>
              <Text style={[styles.summaryValue, { color: p.text }]}>{r.value}</Text>
            </View>
          ))}
        </View>
      );
  }
}

function Form({ draftId }: { draftId: string | null }) {
  const router = useRouter();
  const f = useRegistrationForm(draftId);
  useAndroidBack(f.back);
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const discard = async () => {
    const sure = await confirmDialog({ title: "Descartar o rascunho?", message: "Tudo o que foi preenchido será apagado. Não dá para desfazer.", confirmLabel: "Descartar" });
    if (sure && (await f.discard())) leave();
  };
  if (f.loading) return <SkeletonList rows={4} />;
  if (f.outcome) {
    const { kind, name, access } = f.outcome;
    return (
      <ConfirmationPanel
        testID="cadastro-concluido"
        title={kind === "sent" ? "Cadastro enviado" : "Guardado neste aparelho"}
        message={kind === "sent" ? `${name} já está na lista, aguardando a conferência da administração.` : `Sem conexão agora. ${name} será enviado quando a internet voltar e o app estiver aberto. Depois do envio, o acesso do ponto aparece na ficha dele.`}
      >
        {access ? <AccessCard name={name} access={access} /> : null}
        <ActionButton label="Voltar para a lista" variant="primary" onPress={leave} />
        <ActionButton testID="cadastrar-outro" label="Cadastrar outro ponto" onPress={f.restart} />
      </ConfirmationPanel>
    );
  }
  const review = f.step === REVIEW_STEP;
  return (
    <>
      <Progress step={f.step} />
      <Enter key={f.step} from="right" style={styles.fields}>
        <SectionTitle>{review ? "Confira antes de enviar" : STEPS[f.step]!}</SectionTitle>
        <StepFields f={f} />
      </Enter>
      <ErrorText>{f.error}</ErrorText>
      <View style={styles.pair}>
        {f.step > 0 ? <View style={styles.grow}><ActionButton testID="etapa-voltar" label="Voltar" disabled={f.save.isRunning} onPress={f.back} /></View> : null}
        <View style={styles.grow}>
          {review ? (
            <ActionButton testID="cadastro-enviar" label="Cadastrar ponto" variant="primary" busy={f.save.isRunning} busyLabel="Enviando…" onPress={() => void f.save.trigger()} />
          ) : (
            <ActionButton testID="etapa-continuar" label="Continuar" variant="primary" onPress={f.next} />
          )}
        </View>
      </View>
      {f.saved ? (
        <>
          <Body muted>Rascunho salvo. Dá para sair e continuar depois.</Body>
          <TextLink testID="descartar-rascunho" label="Descartar rascunho" tone="danger" onPress={() => void discard()} />
        </>
      ) : null}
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
      {admin || status === "researcher" ? <Form key={rascunho ?? "novo"} draftId={rascunho ?? null} /> : status === "loading" ? <SkeletonList rows={4} /> : <Body>Acesso restrito à equipe do projeto.</Body>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  progress: { gap: spacing.xs },
  bars: { flexDirection: "row", gap: 6 },
  bar: { flex: 1, height: 5, borderRadius: 3 },
  count: { fontSize: 14, fontWeight: "600" },
  fields: { gap: spacing.md },
  pair: { flexDirection: "row", gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
  small: { width: 108 },
  summaryRow: { flexDirection: "row", gap: spacing.sm, paddingVertical: spacing.xs + 2, borderBottomWidth: StyleSheet.hairlineWidth },
  summaryLabel: { width: 112, fontSize: 14, lineHeight: 20 },
  summaryValue: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: "600" },
});
