import * as Clipboard from "expo-clipboard";
import * as Crypto from "expo-crypto";
import { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { DocumentId, formatDocument } from "@/features/auth/domain/documentId";
import { Chips } from "@/features/research/components/Chips";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { ConfirmationPanel } from "@/shared/ui/ConfirmationPanel";
import { OptionGroup } from "@/shared/ui/OptionGroup";
import { Body, Card, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { TextLink } from "@/shared/ui/TextLink";
import { noSelect } from "@/shared/ui/noSelect";
import { useReduceMotion } from "@/shared/hooks/useReduceMotion";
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
  const [messageCopied, setMessageCopied] = useState(false);
  const [codes, setCodes] = useState<AccessCodeRecord[] | null>(null);
  const [codePage, setCodePage] = useState(1);
  const [codePages, setCodePages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const issueKey = useRef<{ scope: string; key: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await userAdminRepository.accessCodes(codePage, 5);
      if (Array.isArray(result)) { setCodes(result); setCodePages(1); }
      else { setCodes(result.items); setCodePages(result.pages); }
      setError(null);
    } catch (e) {
      setError(errorText(e, "Não foi possível carregar os códigos."));
    } finally {
      setLoading(false);
    }
  }, [codePage]);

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
      const scope = `${type}:${document?.digits ?? ""}`;
      if (issueKey.current?.scope !== scope) issueKey.current = { scope, key: Crypto.randomUUID() };
      const result = type === "researcher"
        ? await userAdminRepository.issueResearcherCode(issueKey.current.key)
        : await userAdminRepository.issueAdminInvite(document!.digits, issueKey.current.key);
      issueKey.current = null;
      setCurrent({
        ...result,
        type,
        state: "issued",
        shareCode: result.code,
        createdAt: new Date().toISOString(),
        redeemedAt: null,
        ...(document ? { targetSuffix: document.digits.slice(-4) } : {}),
      });
      setCopied(false);
      setMessageCopied(false);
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

  const copyShareMessage = useGuardedAction(async () => {
    if (!current) return;
    const expires = DATE_TIME.format(new Date(current.expiresAt));
    const message = `Olá! Use este código de acesso ao Ponto Helô: ${current.code}. Ele pode ser usado uma única vez e vence em ${expires}. Abra o app e informe o código para ativar seu acesso.`;
    try {
      await Clipboard.setStringAsync(message, { android: { isSensitive: true } });
      setMessageCopied(true);
      setError(null);
    } catch (e) {
      setError(errorText(e, "Não foi possível copiar a mensagem."));
    }
  });

  const copyListedCode = async (code: AccessCodeRecord) => {
    if (!code.shareCode) return;
    try { await Clipboard.setStringAsync(code.shareCode, { android: { isSensitive: true } }); setError(null); }
    catch (e) { setError(errorText(e, "Não foi possível copiar o código.")); }
  };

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
        <Body muted>Códigos não utilizados continuam disponíveis para cópia.</Body>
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
        <ConfirmationPanel
          testID="access-code-confirmation"
          title={`Código de ${CODE_TYPE_LABEL[current.type]} pronto`}
          message={`Válido até ${DATE_TIME.format(new Date(current.expiresAt))}. Copie e compartilhe diretamente com a pessoa.`}
        >
          {current.targetSuffix ? <Body muted>{`Vinculado ao CPF final ${current.targetSuffix}.`}</Body> : null}
          <Text selectable accessibilityLabel={`Código ${current.code.split("").join(" ")}`} style={[styles.codeValue, { color: p.text }]}>
            {current.code}
          </Text>
          <ActionButton testID="copiar-codigo-acesso" label={copied ? "Copiar novamente" : "Copiar código"} variant="primary" busy={copy.isRunning} onPress={() => void copy.trigger()} />
          {copied ? <Body>Copiado para a área de transferência.</Body> : null}
          <ActionButton testID="copiar-mensagem-codigo" label={messageCopied ? "Copiar mensagem novamente" : "Copiar mensagem para compartilhar"} busy={copyShareMessage.isRunning} onPress={() => void copyShareMessage.trigger()} />
          {messageCopied ? <Body>Mensagem com o código copiada para a área de transferência.</Body> : null}
          <ActionButton label="Cancelar este código" variant="danger" onPress={() => setCanceling(current)} />
        </ConfirmationPanel>
      ) : null}
      <SectionTitle>Códigos gerados</SectionTitle>
      {loading && codes === null ? <SkeletonList rows={3} testID="access-codes-skeleton" /> : null}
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
          {code.state === "issued" && code.shareCode ? <ActionButton label="Copiar código" onPress={() => void copyListedCode(code)} /> : null}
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
      <PaginationControl page={codePage} pages={codePages} onChange={setCodePage} />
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
  const p = usePalette();
  const [name, setName] = useState(u.name);
  const [access, setAccess] = useState<"none" | "researcher" | "admin" | "conflict">(
    u.admin && u.researcher ? "conflict" : u.admin ? "admin" : u.researcher ? "researcher" : "none",
  );
  const admin = access === "conflict" ? u.admin : access === "admin";
  const researcher = access === "conflict" ? u.researcher : access === "researcher";
  const [point, setPoint] = useState<PointFields | null>(u.point ? { name: u.point.name, activity: u.point.activity, address: u.point.address, phone: u.point.phone, hours: u.point.hours } : null);
  const [email, setEmail] = useState("");
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [error, setError] = useState<string | null>(null);
  const patch = diffUser(u, { name, role: u.role, admin, researcher, point, recoveryEmail: email });
  const dirty = Object.keys(patch).length > 0;
  const reduceMotion = useReduceMotion();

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
    <Modal visible transparent animationType={reduceMotion ? "none" : "slide"} onRequestClose={onClose}>
      <SafeAreaView edges={["top", "bottom", "left", "right"]} style={styles.editorSafe}>
        <View style={styles.editorBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Fechar edição" onPress={onClose} />
          <View testID={`editar-usuario-${u.uid}`} accessibilityViewIsModal style={[styles.editorSheet, { backgroundColor: p.surface3 }]}>
            <View style={[styles.editorHeader, { borderBottomColor: p.border }]}>
              <View style={[styles.editorHandle, { backgroundColor: p.muted }]} />
              <View style={styles.editorTitleRow}>
                <View style={styles.grow}>
                  <Text accessibilityRole="header" style={[styles.editorTitle, { color: p.text }]}>Editar usuária</Text>
                  <Text style={{ color: p.muted }}>{u.name || "Conta sem nome"}</Text>
                </View>
                <Pressable testID={`fechar-editor-${u.uid}`} accessibilityRole="button" accessibilityLabel="Fechar edição" onPress={onClose} style={[styles.editorClose, { backgroundColor: p.surface2 }]}>
                  <X size={20} color={p.muted} />
                </Pressable>
              </View>
            </View>
            <ScrollView contentContainerStyle={styles.editorContent} keyboardShouldPersistTaps="handled">
      <Field label="Nome" value={name} onChangeText={setName} maxLength={80} />
      <Body>Tipo de conta: Usuária</Body>
      <Body>Nível de acesso</Body>
      {u.admin && u.researcher ? <ErrorText>Esta conta tem dois acessos incompatíveis. Escolha apenas um para corrigir.</ErrorText> : null}
      <OptionGroup
        testID={`nivel-acesso-${u.uid}`}
        direction="column"
        options={[
          { value: "none" as const, label: "Usuária" },
          { value: "researcher" as const, label: "Pesquisadora" },
          { value: "admin" as const, label: "Administradora" },
        ]}
        value={access === "conflict" ? null : access}
        onChange={setAccess}
      />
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
      <ActionButton testID={`salvar-${u.uid}`} label="Salvar alterações" variant="primary" disabled={!dirty || access === "conflict"} busy={run.isRunning && confirm === "save"} onPress={() => setConfirm("save")} />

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
            </ScrollView>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

type UsersAdminView = "all" | "list" | "permissions";

/** Contas e acessos (só administração): ver, corrigir níveis e gerir códigos. */
export function UsersAdmin({ view = "all", onNew }: { view?: UsersAdminView; onNew?: () => void } = {}) {
  if (view === "permissions") return <AccessCodesManager />;
  if (view === "list") return <UsersList onNew={onNew} />;
  return (
    <>
      <AccessCodesManager />
      <UsersList />
    </>
  );
}

function OutlineAction({ label, onPress, testID, tone = "neutral" }: { label: string; onPress: () => void; testID: string; tone?: "neutral" | "success" }) {
  const p = usePalette();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.outlineAction,
        noSelect,
        tone === "success"
          ? { borderColor: p.success, backgroundColor: p.successSurface }
          : { borderColor: p.border },
      ]}
    >
      <Text style={{ color: tone === "success" ? p.success : p.text, fontSize: 14, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

function UsersList({ onNew }: { onNew?: () => void }) {
  const p = usePalette();
  const [list, setList] = useState<AdminUser[] | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<UserFilter>("todas");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [details, setDetails] = useState<string | null>(null);
  const load = useCallback(async (targetPage = page) => {
    try {
      const result = await userAdminRepository.list(targetPage, 5);
      if (Array.isArray(result)) {
        setList(result);
        setPages(1);
        setTotal(result.length);
      } else {
        setList(result.items);
        setPages(result.pages);
        setTotal(result.total);
      }
      setLoadFailed(false);
      setError(null);
    } catch (e) {
      setList(null);
      setLoadFailed(true);
      setError(errorText(e, "Não foi possível carregar as contas."));
    }
  }, [page]);
  useEffect(() => {
    void load(page);
  }, [load, page]);
  const all = list ?? [];
  const personal = all.filter((u) => u.role === "user");
  const counts = countUsers(personal);
  const shown = filterUsers(personal, filter, search);
  return (
    <>
      <View style={styles.listHeader}>
        <View style={styles.listHeading}>
          <Text accessibilityRole="header" style={[styles.listTitle, { color: p.text }]}>Lista de Usuárias</Text>
          <Text style={{ color: p.muted, fontSize: 14 }}>{total}</Text>
        </View>
        {onNew ? (
          <Pressable
            testID="nova-usuaria"
            accessibilityRole="button"
            accessibilityLabel="Gerar novo acesso"
            onPress={onNew}
            style={[styles.newUser, noSelect, { backgroundColor: p.primary }]}
          >
            <Text style={{ color: p.onPrimary, fontSize: 15, fontWeight: "800" }}>+ Nova</Text>
          </Pressable>
        ) : null}
      </View>
      <Field testID="busca-contas" label="Buscar por nome" value={search} onChangeText={(value) => { setPage(1); setSearch(value); }} autoCorrect={false} />
      <Chips items={USER_FILTERS.map((f) => ({ id: f.id, label: `${f.label} (${counts[f.id]})` }))} value={filter} onChange={(f) => { setPage(1); setFilter(f as UserFilter); }} />
      <ErrorText onDismiss={() => setError(null)}>{error}</ErrorText>
      {list === null && !loadFailed ? <SkeletonList rows={3} testID="users-skeleton" /> : null}
      {loadFailed ? (
        <>
          <Body muted>Não foi possível carregar as contas.</Body>
          <ActionButton label="Tentar novamente" onPress={() => void load()} />
        </>
      ) : null}
      {list && shown.length === 0 ? <Body muted>Nenhuma conta encontrada.</Body> : null}
      {shown.map((u) => (
        <Card key={u.uid} raised highlighted={open === u.uid}>
          <View style={styles.userTop}>
            <Text style={[styles.name, { color: p.text }]}>{u.name || "(sem nome)"}</Text>
            <Tag label={`${u.disabled ? "Desativada" : "Ativa"} · ${accessLabel(u)}`} tone={u.disabled ? "danger" : "success"} />
          </View>
          <Body muted>{u.hasRecoveryEmail ? "E-mail de recuperação configurado" : "Sem e-mail de recuperação"}</Body>
          {details === u.uid && open !== u.uid ? (
            <View style={styles.details}>
              {u.point ? <Body muted>{`Ponto de acolhimento: ${u.point.name}`}</Body> : null}
              {u.createdAt ? <Body muted>{`Conta criada em ${DATE.format(new Date(u.createdAt))}`}</Body> : null}
              <Body muted>{u.lastLogin ? `Último acesso ${DATE_TIME.format(new Date(u.lastLogin))}` : "Ainda não entrou no app"}</Body>
            </View>
          ) : null}
          {open === u.uid ? (
            <UserEditor
              u={u}
              onClose={() => setOpen(null)}
              onChanged={() => {
                void load(page);
              }}
            />
          ) : (
            <View style={styles.userActions}>
              <OutlineAction testID={`editar-${u.uid}`} label={u.disabled ? "Reativar acesso" : "Editar acesso"} tone="success" onPress={() => { setDetails(null); setOpen(u.uid); }} />
              <OutlineAction
                testID={`detalhes-${u.uid}`}
                label={details === u.uid ? "Ocultar detalhes" : "Ver detalhes"}
                onPress={() => setDetails((current) => current === u.uid ? null : u.uid)}
              />
            </View>
          )}
        </Card>
      ))}
      <PaginationControl page={page} pages={pages} onChange={setPage} />
    </>
  );
}

const styles = StyleSheet.create({
  editorSafe: { flex: 1 },
  editorBackdrop: { flex: 1, backgroundColor: "rgba(20,16,20,0.62)", justifyContent: "flex-end" },
  editorSheet: { maxHeight: "92%", borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden" },
  editorHeader: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: 1 },
  editorHandle: { width: 44, height: 4, borderRadius: 4, alignSelf: "center", marginBottom: spacing.md },
  editorTitleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  editorTitle: { fontSize: 22, fontWeight: "800" },
  editorClose: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  editorContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.lg * 2 },
  grow: { flex: 1 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs },
  listHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  listHeading: { flex: 1, flexDirection: "row", alignItems: "baseline", gap: spacing.xs },
  listTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.3 },
  newUser: { minHeight: 48, borderRadius: radius.pill, paddingHorizontal: spacing.md, justifyContent: "center" },
  userTop: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: spacing.xs },
  userActions: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
  outlineAction: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderRadius: 10, paddingHorizontal: spacing.sm },
  details: { marginTop: spacing.xs },
  name: { fontSize: 20, fontWeight: "800", flexShrink: 1 },
  codeValue: { fontSize: 22, fontWeight: "800", letterSpacing: 1.5, textAlign: "center", paddingVertical: spacing.sm },
  tag: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagText: { fontSize: 12, fontWeight: "800", letterSpacing: 0.4 },
});
