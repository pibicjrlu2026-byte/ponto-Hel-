import * as Clipboard from "expo-clipboard";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { DocumentId, formatDocument } from "@/features/auth/domain/documentId";
import { Chips } from "@/features/research/components/Chips";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, Card, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { userAdminRepository, type AccessCodeRecord, type AccessCodeType } from "../data/userAdminRepository";
import { accessLabel, countUsers, diffUser, filterUsers, USER_FILTERS, type AdminUser, type PointFields, type UserFilter } from "../domain/users";

const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : fallback);
const DATE = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const DATE_TIME = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const CODE_TYPE_LABEL: Record<AccessCodeType, string> = { researcher: "Pesquisadora", admin: "Administração" };
const CODE_STATE_LABEL: Record<AccessCodeRecord["state"], string> = {
  issued: "Disponível para resgate",
  redeemed: "Resgatado",
  revoked: "Cancelado",
  expired: "Expirado",
};

function Tag({ label, tone }: { label: string; tone: "success" | "warning" | "info" | "danger" }) {
  const p = usePalette();
  return (
    <View style={[styles.tag, { backgroundColor: p[`${tone}Surface`] }]}>
      <Text style={[styles.tagText, { color: p[tone] }]}>{label}</Text>
    </View>
  );
}

type CurrentCode = AccessCodeRecord & { code: string; targetSuffix?: string };

/** Emissão, cópia, cancelamento e histórico seguro de códigos de acesso. */
function AccessCodesManager() {
  const p = usePalette();
  const [type, setType] = useState<AccessCodeType>("researcher");
  const [cpf, setCpf] = useState("");
  const [confirmIssue, setConfirmIssue] = useState(false);
  const [canceling, setCanceling] = useState<AccessCodeRecord | null>(null);
  const [current, setCurrent] = useState<CurrentCode | null>(null);
  const [copied, setCopied] = useState(false);
  const [codes, setCodes] = useState<AccessCodeRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setCodes(await userAdminRepository.accessCodes());
      setError(null);
    } catch (e) {
      setError(errorText(e, "Não foi possível carregar os códigos."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const issue = useGuardedAction(async () => {
    const document = type === "admin" ? DocumentId.parse(cpf, ["cpf"]) : null;
    if (type === "admin" && !document) {
      setError("Informe um CPF válido para o convite de administração.");
      setConfirmIssue(false);
      return;
    }
    try {
      const result = type === "researcher"
        ? await userAdminRepository.issueResearcherCode()
        : await userAdminRepository.issueAdminInvite(document!.digits);
      setCurrent({
        ...result,
        type,
        state: "issued",
        createdAt: new Date().toISOString(),
        redeemedAt: null,
        ...(document ? { targetSuffix: document.digits.slice(-4) } : {}),
      });
      setCopied(false);
      setCpf("");
      setError(null);
      await refresh();
    } catch (e) {
      setError(errorText(e, "Não foi possível emitir o código."));
    }
    setConfirmIssue(false);
  });

  const copy = useGuardedAction(async () => {
    if (!current) return;
    try {
      await Clipboard.setStringAsync(current.code, { android: { isSensitive: true } });
      setCopied(true);
      setError(null);
    } catch (e) {
      setError(errorText(e, "Não foi possível copiar o código."));
    }
  });

  const revoke = useGuardedAction(async () => {
    if (!canceling) return;
    try {
      await userAdminRepository.revokeAccessCode(canceling.type, canceling.id);
      if (current?.id === canceling.id) setCurrent(null);
      setCanceling(null);
      setError(null);
      await refresh();
    } catch (e) {
      setCanceling(null);
      setError(errorText(e, "Não foi possível cancelar o código."));
    }
  });

  return (
    <>
      <Card raised>
        <SectionTitle>Gerar código de acesso</SectionTitle>
        <Body muted>O código é mostrado nesta emissão e pode ser copiado. O histórico guarda apenas tipo, situação e validade; não é possível recuperar códigos antigos.</Body>
        <OptionGroup
          testID="tipo-codigo-acesso"
          options={[
            { value: "researcher" as const, label: "Pesquisadora" },
            { value: "admin" as const, label: "Administração" },
          ]}
          value={type}
          onChange={(value) => {
            setType(value);
            setError(null);
          }}
        />
        {type === "admin" ? (
          <Field
            testID="cpf-convite-admin"
            label="CPF da pessoa"
            value={cpf}
            onChangeText={(value) => setCpf(formatDocument(value, ["cpf"]))}
            keyboardType="number-pad"
            maxLength={14}
          />
        ) : null}
        <ErrorText onDismiss={() => setError(null)}>{error}</ErrorText>
        <ActionButton
          testID="emitir-codigo-acesso"
          label={type === "researcher" ? "Gerar código de pesquisadora" : "Gerar convite de administração"}
          variant="primary"
          disabled={type === "admin" && !cpf.trim()}
          busy={issue.isRunning}
          onPress={() => setConfirmIssue(true)}
        />
        <ConfirmModal
          testID="confirm-issue-access-code"
          visible={confirmIssue}
          title={type === "researcher" ? "Gerar código de pesquisadora?" : "Gerar convite de administração?"}
          message={type === "researcher"
            ? "O código individual pode ser usado uma vez e vence em sete dias."
            : "O convite fica vinculado ao CPF, pode ser usado uma vez e vence em 24 horas. A pessoa define a própria senha no cadastro."}
          confirmLabel="Gerar código"
          busy={issue.isRunning}
          busyLabel="Gerando…"
          onConfirm={() => void issue.trigger()}
          onCancel={() => setConfirmIssue(false)}
        />
      </Card>
      {current ? (
        <Card raised>
          <SectionTitle>{`Código de ${CODE_TYPE_LABEL[current.type]}`}</SectionTitle>
          {current.targetSuffix ? <Body muted>{`Vinculado ao CPF final ${current.targetSuffix}.`}</Body> : null}
          <Text selectable accessibilityLabel={`Código ${current.code.split("").join(" ")}`} style={[styles.codeValue, { color: p.text }]}>
            {current.code}
          </Text>
          <Body muted>{`Válido até ${DATE_TIME.format(new Date(current.expiresAt))}. Copie e compartilhe diretamente com a pessoa.`}</Body>
          <ActionButton testID="copiar-codigo-acesso" label={copied ? "Copiar novamente" : "Copiar código"} variant="primary" busy={copy.isRunning} onPress={() => void copy.trigger()} />
          {copied ? <Body>Copiado para a área de transferência.</Body> : null}
          <ActionButton label="Cancelar este código" variant="danger" onPress={() => setCanceling(current)} />
        </Card>
      ) : null}
      <SectionTitle>Códigos gerados</SectionTitle>
      {loading && codes === null ? <Body muted>Carregando códigos…</Body> : null}
      {codes === null && !loading ? (
        <>
          <Body muted>Não foi possível carregar o histórico.</Body>
          <ActionButton label="Tentar novamente" onPress={() => { setLoading(true); void refresh(); }} />
        </>
      ) : null}
      {codes?.length === 0 ? <Body muted>Nenhum código gerado.</Body> : null}
      {codes?.map((code) => (
        <Card key={`${code.type}-${code.id}`} raised>
          <Body>{`${CODE_TYPE_LABEL[code.type]} · ${CODE_STATE_LABEL[code.state]}`}</Body>
          <Body muted>{`Gerado ${DATE_TIME.format(new Date(code.createdAt))} · vence ${DATE_TIME.format(new Date(code.expiresAt))}`}</Body>
          {code.redeemedAt ? <Body muted>{`Resgatado ${DATE_TIME.format(new Date(code.redeemedAt))}`}</Body> : null}
          {code.state === "issued" ? (
            <ActionButton
              testID={`cancelar-codigo-${code.id}`}
              label="Cancelar código"
              variant="danger"
              disabled={revoke.isRunning}
              onPress={() => setCanceling(code)}
            />
          ) : null}
        </Card>
      ))}
      <ConfirmModal
        testID="confirm-revoke-access-code"
        visible={canceling !== null}
        tone="danger"
        title="Cancelar este código?"
        message="Ele deixará de funcionar imediatamente, se ainda não tiver sido resgatado."
        confirmLabel="Cancelar código"
        busy={revoke.isRunning}
        busyLabel="Cancelando…"
        onConfirm={() => void revoke.trigger()}
        onCancel={() => setCanceling(null)}
      />
    </>
  );
}

type Confirm = "disable" | "save" | null;

function UserEditor({ u, onChanged, onClose }: { u: AdminUser; onChanged: () => void; onClose: () => void }) {
  const [name, setName] = useState(u.name);
  const [role, setRole] = useState(u.role);
  const [admin, setAdmin] = useState(u.admin);
  const [researcher, setResearcher] = useState(u.researcher);
  const [point, setPoint] = useState<PointFields | null>(u.point ? { name: u.point.name, activity: u.point.activity, address: u.point.address, phone: u.point.phone, hours: u.point.hours } : null);
  const [email, setEmail] = useState("");
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [error, setError] = useState<string | null>(null);
  const patch = diffUser(u, { name, role, admin, researcher, point, recoveryEmail: email });
  const dirty = Object.keys(patch).length > 0;

  const run = useGuardedAction(async (what: "save" | "disable" | "removeEmail") => {
    try {
      if (what === "save") await userAdminRepository.update(u.uid, patch);
      if (what === "removeEmail") await userAdminRepository.update(u.uid, { recoveryEmail: null });
      if (what === "disable") await userAdminRepository.update(u.uid, { disabled: !u.disabled });
      setError(null);
      setConfirm(null);
      onChanged();
    } catch (e) {
      setConfirm(null);
      setError(errorText(e, "Não foi possível salvar."));
    }
  });

  const setP = (k: keyof PointFields) => (v: string) => setPoint((p) => (p ? { ...p, [k]: v } : p));
  return (
    <>
      <Field label="Nome" value={name} onChangeText={setName} maxLength={80} />
      <Body>Tipo de conta</Body>
      <Chips items={[{ id: "user", label: "Usuária" }, { id: "company", label: "Estabelecimento" }]} value={role} onChange={(r) => setRole(r as AdminUser["role"])} />
      <Body>Nível de acesso</Body>
      <ActionButton label={`${researcher ? "✓ " : ""}Pesquisadora (equipe de campo)`} accessibilityRole="checkbox" accessibilityState={{ checked: researcher }} selected={researcher} onPress={() => setResearcher(!researcher)} />
      <ActionButton label={`${admin ? "✓ " : ""}Administração (contas, aprovações, indicadores)`} accessibilityRole="checkbox" accessibilityState={{ checked: admin }} selected={admin} onPress={() => setAdmin(!admin)} />
      {point ? (
        <>
          <Body>Dados do ponto</Body>
          <Field label="Nome do ponto" value={point.name} onChangeText={setP("name")} maxLength={80} />
          <Field label="Atividade" value={point.activity} onChangeText={setP("activity")} maxLength={80} />
          <Field label="Endereço" value={point.address} onChangeText={setP("address")} maxLength={160} />
          <Field label="Telefone" value={point.phone} onChangeText={setP("phone")} maxLength={20} keyboardType="phone-pad" />
          <Field label="Horário" value={point.hours} onChangeText={setP("hours")} maxLength={80} />
        </>
      ) : null}
      <Field
        label={u.hasRecoveryEmail ? "E-mail de recuperação (tem um cadastrado; digite para trocar)" : "E-mail de recuperação (nenhum cadastrado)"}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={254}
      />
      {u.hasRecoveryEmail ? <TextLink label="Remover o e-mail de recuperação" onPress={() => void run.trigger("removeEmail")} /> : null}
      <ErrorText>{error}</ErrorText>
      <ActionButton testID={`salvar-${u.uid}`} label="Salvar alterações" variant="primary" disabled={!dirty} busy={run.isRunning && confirm === "save"} onPress={() => setConfirm("save")} />

      <SectionTitle>Conta</SectionTitle>
      <ActionButton testID={`desativar-${u.uid}`} label={u.disabled ? "Reativar a conta" : "Desativar a conta"} variant={u.disabled ? "secondary" : "danger"} onPress={() => setConfirm("disable")} />
      <TextLink label="Fechar" onPress={onClose} />

      <ConfirmModal
        visible={confirm === "save"}
        title={`Salvar alterações de ${u.name}?`}
        message={`Muda: ${Object.keys(patch).map((k) => ({ name: "nome", role: "tipo de conta", admin: "administração", researcher: "pesquisadora", point: "dados do ponto", recoveryEmail: "e-mail de recuperação" })[k] ?? k).join(", ")}. A mudança fica registrada.`}
        confirmLabel="Salvar"
        busy={run.isRunning}
        busyLabel="Salvando…"
        onConfirm={() => void run.trigger("save")}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmModal
        visible={confirm === "disable"}
        tone={u.disabled ? "primary" : "danger"}
        title={u.disabled ? `Reativar a conta de ${u.name}?` : `Desativar a conta de ${u.name}?`}
        message={u.disabled ? "A pessoa volta a conseguir entrar." : "A pessoa sai do app agora e não consegue entrar até a conta ser reativada. Nada é apagado."}
        confirmLabel={u.disabled ? "Reativar conta" : "Desativar conta"}
        busy={run.isRunning}
        busyLabel="Salvando…"
        onConfirm={() => void run.trigger("disable")}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

/** Contas e acessos (só administração): ver, corrigir níveis e gerir códigos. */
export function UsersAdmin() {
  const p = usePalette();
  const [list, setList] = useState<AdminUser[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<UserFilter>("todas");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const load = async () => {
    try {
      setList(await userAdminRepository.list());
      setLoadFailed(false);
      setError(null);
    } catch (e) {
      setList(null);
      setLoadFailed(true);
      setError(errorText(e, "Não foi possível carregar as contas."));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const all = list ?? [];
  const counts = countUsers(all);
  const shown = filterUsers(all, filter, search);
  return (
    <>
      <AccessCodesManager />
      <SectionTitle>{`Contas (${all.length})`}</SectionTitle>
      <Field testID="busca-contas" label="Buscar por nome ou ponto" value={search} onChangeText={setSearch} autoCorrect={false} />
      <Chips items={USER_FILTERS.map((f) => ({ id: f.id, label: `${f.label} (${counts[f.id]})` }))} value={filter} onChange={(f) => setFilter(f as UserFilter)} />
      <ErrorText onDismiss={() => setError(null)}>{error}</ErrorText>
      {list === null && !loadFailed ? <Body muted>Carregando…</Body> : null}
      {loadFailed ? (
        <>
          <Body muted>Não foi possível carregar as contas.</Body>
          <ActionButton label="Tentar novamente" onPress={() => void load()} />
        </>
      ) : null}
      {list && shown.length === 0 ? <Body muted>Nenhuma conta encontrada.</Body> : null}
      {shown.map((u) => (
        <Card key={u.uid} raised highlighted={open === u.uid}>
          <View style={styles.row}>
            <Text style={[styles.name, { color: p.text }]}>{u.name || "(sem nome)"}</Text>
            {u.admin ? <Tag label="ADMIN" tone="info" /> : null}
            {u.researcher ? <Tag label="PESQUISADORA" tone="success" /> : null}
            {u.disabled ? <Tag label="DESATIVADA" tone="danger" /> : null}
          </View>
          <Body muted>{accessLabel(u)}{u.point ? ` · ${u.point.name}` : ""}</Body>
          <Body muted>{`${u.createdAt ? `Criada em ${DATE.format(new Date(u.createdAt))}` : ""}${u.lastLogin ? ` · último acesso ${DATE.format(new Date(u.lastLogin))}` : ""}`}</Body>
          {open === u.uid ? (
            <UserEditor
              u={u}
              onClose={() => setOpen(null)}
              onChanged={() => {
                void load();
              }}
            />
          ) : (
            <ActionButton testID={`editar-${u.uid}`} label="Ver e editar" onPress={() => setOpen(u.uid)} />
          )}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs },
  name: { fontSize: 17, fontWeight: "800", flexShrink: 1 },
  codeValue: { fontSize: 22, fontWeight: "800", letterSpacing: 1.5, textAlign: "center", paddingVertical: spacing.sm },
  tag: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagText: { fontSize: 12, fontWeight: "800", letterSpacing: 0.4 },
});
