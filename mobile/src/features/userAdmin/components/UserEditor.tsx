import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { Body, ErrorText, Field } from "@/shared/ui/Screen";
import { Segmented } from "@/shared/ui/Segmented";
import { TextLink } from "@/shared/ui/TextLink";
import { radius, spacing, usePalette } from "@/shared/ui/theme";
import { AdminDocument } from "./AdminDocument";
import { userAdminRepository } from "../data/userAdminRepository";
import { errorText } from "../domain/accessCode";
import { accessLabel, diffUser, type AdminUser } from "../domain/users";

type Access = "none" | "researcher" | "admin";
const ACCESS: { value: Access; label: string }[] = [
  { value: "none", label: "Usuária" },
  { value: "researcher", label: "Pesquisadora" },
  { value: "admin", label: "Administradora" },
];
const DATE = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** Edição de uma conta: um X para fechar, salvar fixo embaixo e desativar em vermelho. */
export function UserEditor({ u, self, onClose, onSaved }: { u: AdminUser; self: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const p = usePalette();
  const both = u.admin && u.researcher;
  const [name, setName] = useState(u.name);
  const [access, setAccess] = useState<Access | null>(both ? null : u.admin ? "admin" : u.researcher ? "researcher" : "none");
  const [email, setEmail] = useState("");
  const [toggling, setToggling] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const patch = diffUser(u, { name, role: u.role, admin: access === null ? u.admin : access === "admin", researcher: access === null ? u.researcher : access === "researcher", recoveryEmail: email });
  const dirty = Object.keys(patch).length > 0;

  const run = useGuardedAction(async (what: "save" | "toggle" | "removeEmail") => {
    try {
      await userAdminRepository.update(u.uid, what === "save" ? patch : what === "toggle" ? { disabled: !u.disabled } : { recoveryEmail: null });
      onSaved(what === "save" ? "Alterações salvas." : what === "removeEmail" ? "E-mail removido." : u.disabled ? "Conta reativada." : "Conta desativada.");
    } catch (e) {
      setToggling(false);
      setRemoving(false);
      setError(errorText(e, "Não foi possível salvar."));
    }
  });

  return (
    <BottomSheet
      visible
      testID={`editar-usuario-${u.uid}`}
      title="Editar usuária"
      onClose={onClose}
      busy={run.isRunning}
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <ActionButton testID={`salvar-${u.uid}`} label="Salvar alterações" variant="primary" disabled={!dirty || !name.trim()} busy={run.isRunning && !toggling && !removing} busyLabel="Salvando…" onPress={() => void run.trigger("save")} />
          {self ? null : <TextLink testID={`desativar-${u.uid}`} label={u.disabled ? "Reativar conta" : "Desativar conta"} align="center" tone={u.disabled ? "primary" : "danger"} onPress={() => setToggling(true)} />}
        </>
      }
    >
      <View style={styles.identity}>
        <Text numberOfLines={1} style={[styles.name, { color: p.text }]}>{u.name || "Conta sem nome"}</Text>
        <View style={[styles.badge, { backgroundColor: u.disabled ? p.dangerSurface : p.successSurface }]}>
          <Text style={[styles.badgeText, { color: u.disabled ? p.danger : p.success }]}>{u.disabled ? "Desativada" : accessLabel(u)}</Text>
        </View>
      </View>
      <AdminDocument uid={u.uid} />
      <Field testID={`nome-${u.uid}`} label="Nome" value={name} onChangeText={setName} maxLength={80} />
      <Field testID={`email-${u.uid}`} label="E-mail" placeholder={u.hasRecoveryEmail ? "Cadastrado. Digite para trocar" : "Sem e-mail cadastrado"} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} />
      {u.hasRecoveryEmail ? <TextLink label="Remover e-mail" tone="danger" onPress={() => setRemoving(true)} /> : null}
      <View style={styles.access}>
        <Text style={[styles.label, { color: p.text }]}>Nível de acesso</Text>
        {both ? <ErrorText>Esta conta tem dois acessos. Escolha um para corrigir.</ErrorText> : null}
        {self ? <Body muted>Você não pode mudar o próprio acesso.</Body> : <Segmented testID={`nivel-acesso-${u.uid}`} options={ACCESS} value={access} onChange={setAccess} />}
      </View>
      <Body muted>{[u.createdAt ? `Conta criada em ${DATE.format(new Date(u.createdAt))}.` : "", u.lastLogin ? `Último acesso em ${DATE.format(new Date(u.lastLogin))}.` : "Ainda não entrou no app."].filter(Boolean).join(" ")}</Body>
      <ConfirmModal
        testID={`confirmar-desativar-${u.uid}`}
        visible={toggling}
        tone={u.disabled ? "primary" : "danger"}
        title={u.disabled ? `Reativar ${u.name}?` : `Desativar ${u.name}?`}
        message={u.disabled ? "A pessoa volta a ter acesso ao sistema." : "A pessoa perde o acesso ao sistema. Nada é apagado."}
        confirmLabel={u.disabled ? "Reativar" : "Desativar"}
        busy={run.isRunning}
        busyLabel="Salvando…"
        onConfirm={() => void run.trigger("toggle")}
        onCancel={() => setToggling(false)}
      />
      <ConfirmModal
        visible={removing}
        tone="danger"
        title="Remover o e-mail?"
        message="Sem e-mail, a pessoa não consegue recuperar a senha sozinha."
        confirmLabel="Remover"
        busy={run.isRunning}
        busyLabel="Salvando…"
        onConfirm={() => void run.trigger("removeEmail")}
        onCancel={() => setRemoving(false)}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { flexShrink: 1, fontSize: 18, fontWeight: "700" },
  badge: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: "700" },
  access: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: "700" },
});
