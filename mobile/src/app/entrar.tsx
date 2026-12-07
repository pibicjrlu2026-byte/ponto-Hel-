import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { Body, ErrorText, Field, Screen } from "@/components/Screen";
import { useGuardedAction } from "@/hooks/useGuardedAction";
import { authErrorMessage, signIn, signUp, type Role } from "@/lib/account";
import { usePalette } from "@/lib/theme";
import { formatCpf, isValidCpf, passwordProblem } from "@/lib/validation";
import { useAuth } from "@/providers/AuthProvider";

export default function EntrarScreen() {
  const palette = usePalette();
  const router = useRouter();
  const { user, reload } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [role, setRole] = useState<Role>("user");
  const [name, setName] = useState("");
  const [cpf, setCpf] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = useGuardedAction(async () => {
    setError(null);
    if (!isValidCpf(cpf)) return setError("CPF inválido. Confira os números.");
    try {
      if (mode === "signup") {
        if (name.trim().length < 2) return setError("Informe seu nome.");
        const problem = passwordProblem(password);
        if (problem) return setError(problem);
        await signUp(name, cpf, password, role);
      } else {
        await signIn(cpf, password);
      }
      await reload();
    } catch (e) {
      setError(authErrorMessage(e));
    }
  });

  if (user) {
    return (
      <Screen title="Tudo certo">
        <Body>Você entrou na sua conta.</Body>
        <ActionButton label="Voltar ao mapa" background={palette.primary} color={palette.onPrimary} onPress={() => router.replace("/")} />
      </Screen>
    );
  }

  return (
    <Screen title={mode === "login" ? "Entrar" : "Criar conta"}>
      {mode === "signup" && (
        <>
          <Body muted>Você é:</Body>
          <View style={styles.row}>
            {(["user", "company"] as const).map((r) => (
              <View key={r} style={styles.flex}>
                <ActionButton
                  label={r === "user" ? "Usuária" : "Estabelecimento"}
                  background={role === r ? palette.primary : palette.surface}
                  color={role === r ? palette.onPrimary : palette.text}
                  accessibilityState={{ selected: role === r }}
                  onPress={() => setRole(r)}
                />
              </View>
            ))}
          </View>
          <Field label={role === "user" ? "Nome" : "Nome do estabelecimento"} value={name} onChangeText={setName} autoComplete="name" />
        </>
      )}
      <Field
        label="CPF"
        testID="cpf"
        value={cpf}
        onChangeText={(t) => setCpf(formatCpf(t))}
        keyboardType="number-pad"
        maxLength={14}
        placeholder="000.000.000-00"
        autoComplete="off"
      />
      <Field label="Senha" testID="senha" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === "login" ? "current-password" : "new-password"} />
      <ErrorText>{error}</ErrorText>
      {mode === "login" && <Body muted>Esqueceu a senha? Peça à equipe do projeto para redefinir.</Body>}
      <ActionButton
        testID="enviar"
        label={mode === "login" ? "Entrar" : "Criar conta"}
        busyLabel="Aguarde…"
        busy={submit.isRunning}
        background={palette.primary}
        color={palette.onPrimary}
        onPress={() => void submit.trigger()}
      />
      <ActionButton
        label={mode === "login" ? "Não tenho conta" : "Já tenho conta"}
        background={palette.surface}
        color={palette.text}
        onPress={() => {
          setError(null);
          setMode(mode === "login" ? "signup" : "login");
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", gap: 10 }, flex: { flex: 1 } });
