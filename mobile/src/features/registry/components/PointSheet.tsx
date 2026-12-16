import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { PointReview } from "@/features/admin/components/PointReviewCard";
import { ACCREDITATION_CRITERIA } from "@/features/admin/domain/criteria";
import { REASON_MAX_LENGTH } from "@/features/admin/domain/decision";
import { usePointReview } from "@/features/admin/hooks/usePointReview";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { fieldworkApi } from "@/features/fieldwork/data/fieldworkApi";
import { firestoreFieldworkRepository } from "@/features/fieldwork/data/fieldworkRepository";
import { ADHESION, labelOf, SHOP_TYPES, STAFF, WOMEN_ON_STAFF } from "@/features/fieldwork/domain/visit";
import { API_URL } from "@/shared/config/env";
import { formatCnpj } from "@/shared/format/cnpj";
import { normalizeSchedule, scheduleProblem, scheduleToHours, type WeeklySchedule } from "@/shared/schedule/weeklySchedule";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { Checkbox } from "@/shared/ui/Checkbox";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { SchedulePicker } from "@/shared/ui/SchedulePicker";
import { Body, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { shareText } from "@/shared/ui/shareText";
import { TextLink } from "@/shared/ui/TextLink";
import { showToast } from "@/shared/ui/toast";
import { spacing, usePalette } from "@/shared/ui/theme";
import { leaveMissingPoint } from "../data/missingPoint";
import { registryApi } from "../data/registryApi";
import { registryChanged } from "../data/registryEvents";
import { originOf, parseCoordinates, toAdminPoint, type RegistryItem } from "../domain/registry";
import { EditReview } from "./EditReview";
import { RegistryBadge } from "./RegistryBadge";

const DATE = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  const p = usePalette();
  if (!value) return null;
  return (
    <View style={[styles.row, { borderBottomColor: p.divider }]}>
      <Text style={[styles.label, { color: p.muted }]}>{label}</Text>
      <Text selectable style={[styles.value, { color: p.text }]}>{value}</Text>
    </View>
  );
}

/** Quem cadastrou, quando e o que foi informado. Contato só aparece para quem pode ver. */
export function RegistryFacts({ item }: { item: RegistryItem }) {
  const pr = item.profile;
  return (
    <View>
      <Row label="Origem" value={originOf(item)} />
      <Row label="Cadastrado por" value={item.mine ? `${item.registeredBy} (você)` : item.registeredBy} />
      <Row label="Data" value={item.createdAt ? DATE.format(new Date(item.createdAt)) : null} />
      <Row label={item.status === "rejected" ? "Recusado por" : "Validado por"} value={item.validatedBy} />
      <Row label="O que não confere" value={item.rejectReason} />
      <Row label="Tipo" value={pr ? labelOf(SHOP_TYPES, pr.shopType) : item.activity} />
      <Row label="Endereço" value={item.address} />
      <Row label="Horário" value={item.hours} />
      <Row label="Telefone" value={item.contact?.phone} />
      <Row label="E-mail" value={item.contact?.email} />
      <Row label="CNPJ" value={item.contact?.cnpj ? formatCnpj(item.contact.cnpj) : null} />
      <Row label="Equipe" value={pr ? labelOf(STAFF, pr.staff) : null} />
      <Row label="Mulheres na equipe" value={pr ? labelOf(WOMEN_ON_STAFF, pr.womenOnStaff) : null} />
      <Row label="Adesão" value={pr ? labelOf(ADHESION, pr.adhesion as 1 | 2 | 3 | 4 | 5) : null} />
      <Row label="Observações" value={pr?.notes} />
      {item.contact === null ? <Body muted>Telefone, e-mail e CNPJ aparecem só para quem cadastrou o ponto e para a administração.</Body> : null}
    </View>
  );
}

type SheetProps = { item: RegistryItem; onClose: () => void };

/** Desativar pede o motivo, que o ponto recebe; reativar pede os critérios. */
export function StatusModal({ item, visible, onClose, onDone, onMissing }: { item: RegistryItem; visible: boolean; onClose: () => void; onDone: () => void; onMissing: () => void }) {
  const r = usePointReview(toAdminPoint(item), onDone, undefined, (e) => leaveMissingPoint(e, item.id, onMissing));
  const off = item.status === "liberado";
  return (
    <ConfirmModal
      testID={`status-${item.id}`}
      visible={visible}
      tone={off ? "danger" : "primary"}
      title={off ? `Desativar ${item.name}?` : `Reativar ${item.name}?`}
      message={off ? "O ponto sai do mapa e deixa de receber alertas. O responsável recebe o motivo." : "Com a formação em dia, o ponto volta ao mapa e a receber alertas. Confira os critérios."}
      confirmLabel={off ? "Desativar" : "Reativar"}
      busy={r.decide.isRunning}
      busyLabel="Salvando…"
      confirmDisabled={off ? !r.reason.trim() : r.criteria.length === 0}
      onConfirm={() => void r.decide.trigger(off ? "bloqueado" : "liberado")}
      onCancel={onClose}
    >
      {off ? (
        <Field testID={`motivo-${item.id}`} label="Motivo" value={r.reason} onChangeText={r.setReason} maxLength={REASON_MAX_LENGTH} multiline />
      ) : (
        ACCREDITATION_CRITERIA.map((k) => <Checkbox key={k.id} label={k.label} checked={r.criteria.includes(k.id)} onChange={() => r.toggle(k.id)} />)
      )}
      <ErrorText>{r.error}</ErrorText>
    </ConfirmModal>
  );
}

/** Ponto com conta: a administração corrige os dados e liga ou desliga o ponto. */
function EditPoint({ item, onClose, onReport }: SheetProps & { onReport: () => void }) {
  const before = { name: item.name, activity: item.activity, address: item.address, phone: item.contact?.phone ?? "" };
  const place = { lat: item.coordinates ? String(item.coordinates.lat) : "", lng: item.coordinates ? String(item.coordinates.lng) : "" };
  const [position, setPosition] = useState(place);
  const [schedule, setSchedule] = useState<WeeklySchedule>(item.schedule ?? []);
  const [form, setForm] = useState(before);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const patch = Object.fromEntries((Object.keys(before) as (keyof typeof form)[]).filter((k) => form[k].trim() !== before[k]).map((k) => [k, form[k].trim()]));
  // Só vai se mudou: o texto e os dias seguem juntos, para o mapa não mostrar um e usar o outro.
  const nextSchedule = normalizeSchedule(schedule);
  const scheduleChanged = schedule.length > 0 && JSON.stringify(nextSchedule) !== JSON.stringify(normalizeSchedule(item.schedule ?? []));
  const moved = position.lat.trim() !== place.lat || position.lng.trim() !== place.lng;
  const changed = moved || Object.keys(patch).length > 0 || scheduleChanged;
  const done = (text: string) => {
    registryChanged();
    showToast(text);
    onClose();
  };
  const save = useGuardedAction(async () => {
    const coordinates = moved ? parseCoordinates(position.lat, position.lng) : null;
    const problem = moved && !coordinates ? "Confira a latitude e a longitude, como -9.6498 e -35.7089." : scheduleChanged ? scheduleProblem(schedule) : null;
    setError(problem);
    if (problem) return;
    try {
      await registryApi.updatePoint(item.id, { ...patch, ...(coordinates ?? {}), ...(scheduleChanged ? { hours: scheduleToHours(nextSchedule), schedule: nextSchedule } : {}) });
      done("Alterações salvas.");
    } catch (e) {
      if (leaveMissingPoint(e, item.id, onClose)) return;
      setError(message(e, "Não foi possível salvar."));
    }
  });
  const active = item.status === "liberado";
  return (
    <BottomSheet
      visible
      testID={`ponto-${item.id}`}
      title="Editar ponto"
      onClose={onClose}
      busy={save.isRunning}
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <ActionButton testID={`salvar-ponto-${item.id}`} label="Salvar alterações" variant="primary" disabled={!changed || !form.name.trim()} busy={save.isRunning} busyLabel="Salvando…" onPress={() => void save.trigger()} />
          <TextLink testID={`toggle-${item.id}`} label={active ? "Desativar ponto" : "Reativar ponto"} align="center" tone={active ? "danger" : "primary"} onPress={() => setChanging(true)} />
        </>
      }
    >
      <RegistryBadge item={item} />
      <Body muted>{originOf(item)}</Body>
      <Field label="Nome" value={form.name} onChangeText={set("name")} maxLength={80} />
      <Field label="Atividade" value={form.activity} onChangeText={set("activity")} maxLength={80} />
      <Field label="Endereço" value={form.address} onChangeText={set("address")} maxLength={160} />
      <View style={styles.pair}>
        <View style={styles.half}><Field testID="ponto-latitude" label="Latitude" value={position.lat} onChangeText={(lat) => setPosition((v) => ({ ...v, lat }))} maxLength={20} keyboardType="numbers-and-punctuation" /></View>
        <View style={styles.half}><Field testID="ponto-longitude" label="Longitude" value={position.lng} onChangeText={(lng) => setPosition((v) => ({ ...v, lng }))} maxLength={20} keyboardType="numbers-and-punctuation" /></View>
      </View>
      <Body muted>É esta posição que o mapa usa. Ao mudar o endereço, corrija as duas.</Body>
      <Field label="Telefone" value={form.phone} onChangeText={set("phone")} maxLength={20} keyboardType="phone-pad" />
      <Field label="CNPJ" value={item.contact?.cnpj ? formatCnpj(item.contact.cnpj) : "Não informado"} editable={false} />
      <SectionTitle>Horário de funcionamento</SectionTitle>
      {!item.schedule && item.hours ? <Body muted>{`Horário atual: ${item.hours}. Para trocar, escolha os dias abaixo.`}</Body> : null}
      <SchedulePicker value={schedule} onChange={setSchedule} />
      <TextLink testID={`historico-${item.id}`} label="Ver formação, avaliações e histórico" onPress={onReport} />
      {changing ? <StatusModal item={item} visible onClose={() => setChanging(false)} onMissing={onClose} onDone={() => done(active ? "Ponto desativado." : "Ponto reativado.")} /> : null}
    </BottomSheet>
  );
}

/** Cadastro da equipe: dados, validação (administração) e convite para o ponto criar a conta. */
function VisitSheet({ item, onClose, admin }: SheetProps & { admin: boolean }) {
  const { user, profile } = useAuth();
  const [deciding, setDeciding] = useState<boolean | null>(null);
  const [code, setCode] = useState(item.inviteCode);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canInvite = item.kind === "visit" && item.status === "validated" && (admin || item.mine);
  const decide = useGuardedAction(async () => {
    if (deciding === null) return;
    try {
      await registryApi.decideVisit(item.id, deciding, reason.trim());
      registryChanged();
      showToast(deciding ? "Cadastro validado." : "Cadastro recusado.");
      onClose();
    } catch (e) {
      if (leaveMissingPoint(e, item.id, onClose)) return;
      setDeciding(null);
      setError(message(e, "Não foi possível salvar a decisão."));
    }
  });
  const share = useGuardedAction(async () => {
    if (!user || !profile) return;
    try {
      // Código vencido ou já usado não serve: gera outro em vez de mandar um que não funciona.
      const invite = code && (await firestoreFieldworkRepository.inviteUsable(code)) ? code : (await firestoreFieldworkRepository.createInvite({ id: item.id, shopName: item.name, shopType: item.profile?.shopType ?? "outro" }, { uid: user.uid, name: profile.name }));
      setCode(invite);
      const how = await shareText("Convite do Ponto Helô", `Convite para ${item.name} ser um ponto de acolhimento (${API_URL}/app/):\n\n${invite}\n\nCrie a conta como ponto de acolhimento e informe este código no cadastro do ponto.`);
      setNotice(how === "copied" ? "Mensagem copiada. Cole na conversa com o ponto." : how === "shared" ? "Convite compartilhado." : null);
      setError(null);
      registryChanged();
    } catch {
      setError("Não foi possível gerar o convite.");
    }
  });
  const email = useGuardedAction(async () => {
    try {
      setNotice(`Convite enviado para ${(await fieldworkApi.sendInvite(item.id)).email}.`);
      setError(null);
    } catch (e) {
      setError(message(e, "Não foi possível enviar o convite."));
    }
  });
  const pending = admin && item.status === "pending";
  const refused = admin && item.status === "rejected";
  return (
    <BottomSheet
      visible
      testID={`ponto-${item.id}`}
      title={item.name}
      onClose={onClose}
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          {notice ? <Body>{notice}</Body> : null}
          {pending ? (
            <>
              <ActionButton testID={`validar-${item.id}`} label="Validar cadastro" variant="primary" onPress={() => setDeciding(true)} />
              <TextLink testID={`recusar-${item.id}`} label="Dados não conferem" align="center" tone="danger" onPress={() => setDeciding(false)} />
            </>
          ) : null}
          {refused ? <ActionButton testID={`validar-${item.id}`} label="Dados corrigidos: validar" variant="primary" onPress={() => setDeciding(true)} /> : null}
          {canInvite ? <ActionButton testID={`convidar-${item.id}`} label="Compartilhar convite" variant="primary" busy={share.isRunning} onPress={() => void share.trigger()} /> : null}
          {canInvite && item.contact?.email ? <TextLink label="Enviar convite por e-mail" align="center" onPress={() => void email.trigger()} /> : null}
        </>
      }
    >
      <RegistryBadge item={item} />
      <RegistryFacts item={item} />
      {code && canInvite ? <Body>{`Código de convite: ${code}`}</Body> : null}
      <ConfirmModal
        testID={`decidir-${item.id}`}
        visible={deciding !== null}
        tone={deciding === false ? "danger" : "primary"}
        title={deciding === false ? "Os dados não conferem?" : `Validar ${item.name}?`}
        message={deciding === false ? "O cadastro sai da fila e aparece em Desativados. Quem cadastrou vê o motivo, e dá para validar depois." : "Depois de validado, o ponto pode receber o convite para criar a conta. Ele só entra no mapa após a formação e a aprovação."}
        confirmLabel={deciding === false ? "Recusar cadastro" : "Validar"}
        busy={decide.isRunning}
        busyLabel="Salvando…"
        confirmDisabled={deciding === false && !reason.trim()}
        onConfirm={() => void decide.trigger()}
        onCancel={() => setDeciding(null)}
      >
        {deciding === false ? <Field testID={`motivo-recusa-${item.id}`} label="O que não confere" value={reason} onChangeText={setReason} maxLength={300} multiline /> : null}
      </ConfirmModal>
    </BottomSheet>
  );
}

/** Folha de um ponto, conforme o perfil e a situação. */
export function PointSheet({ item, admin, onClose, onReport }: SheetProps & { admin: boolean; onReport: (item: RegistryItem) => void }) {
  const [openPoint, setOpenPoint] = useState(false);
  if (item.kind === "point" && admin && item.edit && !openPoint) return <EditReview item={item} edit={item.edit} onClose={onClose} onOpenPoint={() => setOpenPoint(true)} />;
  if (item.kind === "point" && admin) {
    if (item.status !== "pending") return <EditPoint item={item} onClose={onClose} onReport={() => onReport(item)} />;
    return (
      <BottomSheet visible testID={`ponto-${item.id}`} title={`Validar ${item.name}`} onClose={onClose}>
        <PointReview point={toAdminPoint(item)} onError={(e) => leaveMissingPoint(e, item.id, onClose)} onDecided={() => { registryChanged(); showToast("Decisão salva. O ponto foi avisado."); onClose(); }} />
      </BottomSheet>
    );
  }
  return <VisitSheet item={item} onClose={onClose} admin={admin} />;
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: spacing.sm },
  half: { flex: 1 },
  row: { flexDirection: "row", gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { width: 120, fontSize: 14, lineHeight: 20 },
  value: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: "600" },
});
