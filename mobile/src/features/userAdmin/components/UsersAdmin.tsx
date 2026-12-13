import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { DocumentId, formatDocument } from "@/features/auth/domain/documentId";
import { Chips } from "@/features/research/components/Chips";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { Body, Card, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { userAdminRepository } from "../data/userAdminRepository";
import { accessLabel, countUsers, diffUser, filterUsers, USER_FILTERS, type AdminUser, type PointFields, type UserFilter } from "../domain/users";

const errorText = (e: unknown, fallback: string) => (e instanceof Error && e.message && !/fetch|network/i.test(e.message) ? e.message : fallback);
const DATE = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

function Tag({ label, tone }: { label: string; tone: "success" | "warning" | "info" | "danger" }) {
  const p = usePalette();
  return (
    <View style={[styles.tag, { backgroundColor: p[`${tone}Surface`] }]}>
      <Text style={[styles.tagText, { color: p[tone] }]}>{label}</Text>
    </View>
  );
}

/** Troca o código que a equipe digita para virar pesquisadora. */
function TeamCodeCard() {
  const [confirm, setConfirm] = useState(false);
  const [issued, setIssued] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = useGuardedAction(async () => {
    try {
      setIssued(await userAdminRepository.issueResearcherCode());
      setError(null);
    } catch (e) {
      setError(errorText(e, "Não foi possível emitir o código."));
    }
    setConfirm(false);
  });
  const expires = issued ? new Date(issued.expiresAt).toLocaleString("pt-BR") : null;
  return (
    <Card raised>
      <SectionTitle>Códigos de acesso à pesquisa</SectionTitle>
      <Body muted>Emita um código individual para uma pessoa. Cada código pode ser usado uma vez e vence em sete dias. Envie-o diretamente; o código só será exibido aqui nesta sessão.</Body>
      <ErrorText>{error}</ErrorText>
      {issued ? <Body>Código: {issued.code} · válido até {expires}</Body> : null}
      <ActionButton testID="emitir-codigo-pesquisadora" label="Emitir código de pesquisadora" variant="primary" onPress={() => setConfirm(true)} />
      <ConfirmModal
        visible={confirm}
        title="Emitir código de uso único?"
        message="Será criado um código individual, válido por sete dias e utilizável por apenas uma conta."
        confirmLabel="Emitir código"
        busy={save.isRunning}
        busyLabel="Emitindo…"
        onConfirm={() => void save.trigger()}
        onCancel={() => setConfirm(false)}
      />
    </Card>
  );
}

function AdminInviteCard() {
  const [cpf, setCpf] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [issued, setIssued] = useState<{ code: string; expiresAt: string; targetSuffix: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const issue = useGuardedAction(async () => {
    const document = DocumentId.parse(cpf, ["cpf"]);
    if (!document) {
      setError("Informe um CPF válido.");
      setConfirm(false);
      return;
    }
    try {
      const result = await userAdminRepository.issueAdminInvite(document.digits);
      setIssued({ ...result, targetSuffix: document.digits.slice(-4) });
      setCpf("");
      setError(null);
    } catch (e) {
      setError(errorText(e, "Não foi possível emitir o convite."));
    }
    setConfirm(false);
  });
  return (
    <Card raised>
      <SectionTitle>Convidar nova pessoa administradora</SectionTitle>
      <Body muted>O convite fica vinculado ao CPF, pode ser usado uma vez e vence em 24 horas. A pessoa informa CPF e código no cadastro e define a própria senha. O código não será exibido novamente.</Body>
      <Field
        testID="cpf-convite-admin"
        label="CPF da pessoa"
        value={cpf}
        onChangeText={(value) => setCpf(formatDocument(value, ["cpf"]))}
        keyboardType="number-pad"
        maxLength={14}
      />
      <ErrorText>{error}</ErrorText>
      {issued ? (
        <Body>
          {`Convite para CPF final ${issued.targetSuffix}: ${issued.code}. Válido até ${new Date(issued.expiresAt).toLocaleString("pt-BR")}. Compartilhe diretamente com a pessoa.`}
        </Body>
      ) : null}
      <ActionButton
        testID="emitir-convite-admin"
        label="Emitir convite de administração"
        variant="primary"
        disabled={!cpf.trim()}
        busy={issue.isRunning}
        onPress={() => setConfirm(true)}
      />
      <ConfirmModal
        visible={confirm}
        title="Emitir convite de administração?"
        message="Quem tiver o código precisará usar o CPF vinculado para criar a conta e escolher a própria senha. O convite expira em 24 horas."
        confirmLabel="Emitir convite"
        busy={issue.isRunning}
        busyLabel="Emitindo…"
        onConfirm={() => void issue.trigger()}
        onCancel={() => setConfirm(false)}
      />
    </Card>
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

/** Contas e acessos (só administração): ver, corrigir, nível de acesso e emitir códigos de pesquisadora. */
export function UsersAdmin() {
  const p = usePalette();
  const [list, setList] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<UserFilter>("todas");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const load = async () => {
    try {
      setList(await userAdminRepository.list());
      setError(null);
    } catch (e) {
      setList([]);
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
      <TeamCodeCard />
      <AdminInviteCard />
      <SectionTitle>{`Contas (${all.length})`}</SectionTitle>
      <Field testID="busca-contas" label="Buscar por nome ou ponto" value={search} onChangeText={setSearch} autoCorrect={false} />
      <Chips items={USER_FILTERS.map((f) => ({ id: f.id, label: `${f.label} (${counts[f.id]})` }))} value={filter} onChange={(f) => setFilter(f as UserFilter)} />
      <ErrorText>{error}</ErrorText>
      {list === null ? <Body muted>Carregando…</Body> : null}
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
  tag: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagText: { fontSize: 12, fontWeight: "800", letterSpacing: 0.4 },
});
