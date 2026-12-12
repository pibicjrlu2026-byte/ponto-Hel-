import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Chips } from "@/features/research/components/Chips";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { Body, Card, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { userAdminRepository } from "../data/userAdminRepository";
import { accessLabel, countUsers, diffUser, filterUsers, teamCodeProblem, USER_FILTERS, type AdminUser, type PointFields, type UserFilter } from "../domain/users";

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
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const problem = code ? teamCodeProblem(code) : null;
  const save = useGuardedAction(async () => {
    try {
      await userAdminRepository.changeTeamCode(code);
      setDone(`Código trocado. Passe o novo código à equipe pessoalmente: ${code.toUpperCase()}`);
      setCode("");
      setError(null);
    } catch (e) {
      setError(errorText(e, "Não foi possível trocar o código."));
    }
    setConfirm(false);
  });
  return (
    <Card raised>
      <SectionTitle>Código da equipe do projeto</SectionTitle>
      <Body muted>Quem digita este código no app vira pesquisadora. Ao trocar, o antigo para de valer na hora; quem já é da equipe continua.</Body>
      <Field testID="novo-codigo" label="Novo código (ex.: PH-2027-ABCD)" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={40} />
      {problem ? <Body muted>{problem}</Body> : null}
      <ErrorText>{error}</ErrorText>
      {done ? <Body>{done}</Body> : null}
      <ActionButton testID="trocar-codigo" label="Trocar código" variant="primary" disabled={!code || problem !== null} onPress={() => setConfirm(true)} />
      <ConfirmModal
        visible={confirm}
        title="Trocar o código da equipe?"
        message={`O código atual para de valer agora. O novo será ${code.toUpperCase()}.`}
        confirmLabel="Trocar código"
        busy={save.isRunning}
        busyLabel="Trocando…"
        onConfirm={() => void save.trigger()}
        onCancel={() => setConfirm(false)}
      />
    </Card>
  );
}

type Confirm = "reset" | "disable" | "save" | null;

function UserEditor({ u, onChanged, onClose }: { u: AdminUser; onChanged: () => void; onClose: () => void }) {
  const [name, setName] = useState(u.name);
  const [role, setRole] = useState(u.role);
  const [admin, setAdmin] = useState(u.admin);
  const [researcher, setResearcher] = useState(u.researcher);
  const [point, setPoint] = useState<PointFields | null>(u.point ? { name: u.point.name, activity: u.point.activity, address: u.point.address, phone: u.point.phone, hours: u.point.hours } : null);
  const [email, setEmail] = useState("");
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const patch = diffUser(u, { name, role, admin, researcher, point, recoveryEmail: email });
  const dirty = Object.keys(patch).length > 0;

  const run = useGuardedAction(async (what: "save" | "reset" | "disable" | "removeEmail") => {
    try {
      if (what === "save") await userAdminRepository.update(u.uid, patch);
      if (what === "removeEmail") await userAdminRepository.update(u.uid, { recoveryEmail: null });
      if (what === "disable") await userAdminRepository.update(u.uid, { disabled: !u.disabled });
      if (what === "reset") setLink(await userAdminRepository.resetLink(u.uid));
      setError(null);
      setConfirm(null);
      if (what !== "reset") onChanged();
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

      <SectionTitle>Senha</SectionTitle>
      <Body muted>A administração não vê nem escolhe senha. Gere um link de uso único (vale 1 hora) e entregue à pessoa: ela mesma cria a senha nova, e as sessões abertas caem.</Body>
      {link ? (
        <Card highlighted>
          <Text selectable style={styles.link}>{link.url}</Text>
          <Body muted>{`Vale até ${new Date(link.expiresAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}. Só funciona uma vez.`}</Body>
          <ActionButton
            label={copied ? "Copiado ✓" : "Copiar link"}
            onPress={() => {
              void Clipboard.setStringAsync(link.url).then(() => setCopied(true));
            }}
          />
        </Card>
      ) : (
        <ActionButton testID={`link-senha-${u.uid}`} label="Gerar link de nova senha" onPress={() => setConfirm("reset")} />
      )}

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
        visible={confirm === "reset"}
        title="Gerar link de nova senha?"
        message={`O link vale 1 hora e uma vez só. Entregue só para ${u.name}, de preferência pessoalmente. A geração fica registrada.`}
        confirmLabel="Gerar link"
        busy={run.isRunning}
        busyLabel="Gerando…"
        onConfirm={() => void run.trigger("reset")}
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

/** Contas e acessos (só administração): ver, corrigir, nível de acesso, link de senha e código da equipe. */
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
  link: { fontSize: 14, fontFamily: "monospace" },
});
