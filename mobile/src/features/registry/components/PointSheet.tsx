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
import { userAdminRepository } from "@/features/userAdmin/data/userAdminRepository";
import { API_URL } from "@/shared/config/env";
import { formatCnpj } from "@/shared/format/cnpj";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { Checkbox } from "@/shared/ui/Checkbox";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { shareText } from "@/shared/ui/shareText";
import { TextLink } from "@/shared/ui/TextLink";
import { spacing, usePalette } from "@/shared/ui/theme";
import { registryApi } from "../data/registryApi";
import { registryChanged } from "../data/registryEvents";
import { toAdminPoint, type RegistryItem } from "../domain/registry";
import { RegistryBadge } from "./RegistryBadge";

const DATE = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  const p = usePalette();
  if (!value) return null;
  return (
    <View style={[styles.row, { borderBottomColor: p.border }]}>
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
      <Row label="Cadastrado por" value={item.mine ? `${item.registeredBy} (você)` : item.registeredBy} />
      <Row label="Data" value={item.createdAt ? DATE.format(new Date(item.createdAt)) : null} />
      <Row label="Validado por" value={item.validatedBy} />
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
export function StatusModal({ item, visible, onClose, onDone }: { item: RegistryItem; visible: boolean; onClose: () => void; onDone: () => void }) {
  const r = usePointReview(toAdminPoint(item), onDone);
  const off = item.status === "liberado";
  return (
    <ConfirmModal
      testID={`status-${item.id}`}
      visible={visible}
      tone={off ? "danger" : "primary"}
      title={off ? `Desativar ${item.name}?` : `Reativar ${item.name}?`}
      message={off ? "O ponto sai do mapa e deixa de receber alertas. O responsável recebe o motivo." : "O ponto volta ao mapa e a receber alertas. Confira os critérios."}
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
  const before = { name: item.name, activity: item.activity, address: item.address, phone: item.contact?.phone ?? "", hours: item.hours };
  const [form, setForm] = useState(before);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const patch = Object.fromEntries((Object.keys(before) as (keyof typeof form)[]).filter((k) => form[k].trim() !== before[k]).map((k) => [k, form[k].trim()]));
  const done = () => {
    registryChanged();
    onClose();
  };
  const save = useGuardedAction(async () => {
    try {
      await userAdminRepository.update(item.id, { point: patch });
      done();
    } catch (e) {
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
          <ActionButton testID={`salvar-ponto-${item.id}`} label="Salvar alterações" variant="primary" disabled={!Object.keys(patch).length || !form.name.trim()} busy={save.isRunning} busyLabel="Salvando…" onPress={() => void save.trigger()} />
          <TextLink testID={`toggle-${item.id}`} label={active ? "Desativar ponto" : "Reativar ponto"} align="center" tone={active ? "danger" : "primary"} onPress={() => setChanging(true)} />
        </>
      }
    >
      <RegistryBadge status={item.status} />
      <Field label="Nome" value={form.name} onChangeText={set("name")} maxLength={80} />
      <Field label="Atividade" value={form.activity} onChangeText={set("activity")} maxLength={80} />
      <Field label="Endereço" value={form.address} onChangeText={set("address")} maxLength={160} />
      <Field label="Telefone" value={form.phone} onChangeText={set("phone")} maxLength={20} keyboardType="phone-pad" />
      <Field label="Horário" value={form.hours} onChangeText={set("hours")} maxLength={80} />
      <Field label="CNPJ" value={item.contact?.cnpj ? formatCnpj(item.contact.cnpj) : "Não informado"} editable={false} />
      <TextLink testID={`historico-${item.id}`} label="Ver formação, avaliações e histórico" onPress={onReport} />
      {changing ? <StatusModal item={item} visible onClose={() => setChanging(false)} onDone={done} /> : null}
    </BottomSheet>
  );
}

/** Cadastro da equipe: dados, validação (administração) e convite para o ponto criar a conta. */
function VisitSheet({ item, onClose, admin }: SheetProps & { admin: boolean }) {
  const { user, profile } = useAuth();
  const [deciding, setDeciding] = useState<boolean | null>(null);
  const [code, setCode] = useState(item.inviteCode);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canInvite = item.kind === "visit" && item.status === "validated" && (admin || item.mine);
  const decide = useGuardedAction(async () => {
    if (deciding === null) return;
    try {
      await registryApi.decideVisit(item.id, deciding);
      registryChanged();
      onClose();
    } catch (e) {
      setDeciding(null);
      setError(message(e, "Não foi possível salvar a decisão."));
    }
  });
  const share = useGuardedAction(async () => {
    if (!user || !profile) return;
    try {
      const invite = code ?? (await firestoreFieldworkRepository.createInvite({ id: item.id, shopName: item.name, shopType: item.profile?.shopType ?? "outro" }, { uid: user.uid, name: profile.name }));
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
          {canInvite ? <ActionButton testID={`convidar-${item.id}`} label="Compartilhar convite" variant="primary" busy={share.isRunning} onPress={() => void share.trigger()} /> : null}
          {canInvite && item.contact?.email ? <TextLink label="Enviar convite por e-mail" align="center" onPress={() => void email.trigger()} /> : null}
        </>
      }
    >
      <RegistryBadge status={item.status} />
      <RegistryFacts item={item} />
      {code && canInvite ? <Body>{`Código de convite: ${code}`}</Body> : null}
      <ConfirmModal
        testID={`decidir-${item.id}`}
        visible={deciding !== null}
        tone={deciding === false ? "danger" : "primary"}
        title={deciding === false ? "Os dados não conferem?" : `Validar ${item.name}?`}
        message={deciding === false ? "O cadastro sai da fila e aparece em Desativados." : "Depois de validado, o ponto pode receber o convite para criar a conta. Ele só entra no mapa após a formação e a aprovação."}
        confirmLabel={deciding === false ? "Recusar cadastro" : "Validar"}
        busy={decide.isRunning}
        busyLabel="Salvando…"
        onConfirm={() => void decide.trigger()}
        onCancel={() => setDeciding(null)}
      />
    </BottomSheet>
  );
}

/** Folha de um ponto, conforme o perfil e a situação. */
export function PointSheet({ item, admin, onClose, onReport }: SheetProps & { admin: boolean; onReport: (item: RegistryItem) => void }) {
  if (item.kind === "point" && admin) {
    if (item.status !== "pending") return <EditPoint item={item} onClose={onClose} onReport={() => onReport(item)} />;
    return (
      <BottomSheet visible testID={`ponto-${item.id}`} title={`Validar ${item.name}`} onClose={onClose}>
        <PointReview point={toAdminPoint(item)} onDecided={() => { registryChanged(); onClose(); }} />
      </BottomSheet>
    );
  }
  return <VisitSheet item={item} onClose={onClose} admin={admin} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { width: 120, fontSize: 14, lineHeight: 20 },
  value: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: "600" },
});
