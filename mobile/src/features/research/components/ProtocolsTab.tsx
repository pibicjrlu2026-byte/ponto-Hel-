import { Check, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useGuardedAction } from "@/shared/hooks/useGuardedAction";
import { ActionButton } from "@/shared/ui/ActionButton";
import { confirmDialog } from "@/shared/ui/confirm";
import { noSelect } from "@/shared/ui/noSelect";
import { Body, Card, ErrorText, Field, SectionTitle } from "@/shared/ui/Screen";
import { TextLink } from "@/shared/ui/TextLink";
import { fontSize, radius, spacing, usePalette } from "@/shared/ui/theme";
import { researchRepository } from "../data/researchRepository";
import { MAX_OPTIONS, nextQuestionId, questionProblem, removeQuestion, replaceQuestion, type DraftModule, type DraftQuestion, type StaffProtocol } from "../domain/protocolDraft";
import { Chips } from "./Chips";

function QuestionView({ q, onEdit }: { q: DraftQuestion; onEdit: () => void }) {
  const p = usePalette();
  return (
    <Card raised>
      <Text style={[styles.hint, { color: p.muted }]}>Pergunta do teste para colaboradores:</Text>
      <Text style={[styles.prompt, { color: p.text }]}>{q.prompt}</Text>
      {q.options.map((o, i) => {
        const right = i === q.answer;
        return (
          <View key={i} style={[styles.option, { backgroundColor: right ? p.successSurface : p.dangerSurface, borderColor: right ? p.success : p.danger }]}>
            {right ? <Check color={p.success} size={18} /> : <X color={p.danger} size={18} />}
            <View style={styles.grow}>
              <Text style={[styles.optionText, { color: p.text }]}>{o}</Text>
              <Text style={[styles.tag, { color: right ? p.success : p.danger }]}>{right ? "RESPOSTA CERTA" : "RESPOSTA ERRADA"}</Text>
            </View>
          </View>
        );
      })}
      <TextLink label="Editar pergunta" onPress={onEdit} />
    </Card>
  );
}

function QuestionEditor({ initial, onSave, onRemove, onCancel }: { initial: DraftQuestion; onSave: (q: DraftQuestion) => void; onRemove: () => void; onCancel: () => void }) {
  const p = usePalette();
  const [q, setQ] = useState(initial);
  const problem = questionProblem(q);
  const setOption = (i: number, text: string) => setQ({ ...q, options: q.options.map((o, j) => (j === i ? text : o)) });
  return (
    <Card highlighted>
      <Field label="Pergunta" value={q.prompt} onChangeText={(prompt) => setQ({ ...q, prompt })} multiline maxLength={300} />
      {q.options.map((o, i) => (
        <View key={i} style={styles.editRow}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ selected: q.answer === i }}
            accessibilityLabel={`Marcar a resposta ${i + 1} como certa`}
            onPress={() => setQ({ ...q, answer: i })}
            style={[styles.radio, noSelect, { borderColor: p.success, backgroundColor: q.answer === i ? p.success : "transparent" }]}
          />
          <View style={styles.grow}>
            <Field label={`Resposta ${i + 1}${q.answer === i ? " (certa)" : ""}`} value={o} onChangeText={(t) => setOption(i, t)} maxLength={200} />
          </View>
          {q.options.length > 2 ? (
            <Pressable accessibilityLabel={`Tirar a resposta ${i + 1}`} onPress={() => setQ({ ...q, options: q.options.filter((_, j) => j !== i), answer: q.answer === i ? 0 : q.answer > i ? q.answer - 1 : q.answer })} style={noSelect}>
              <X color={p.danger} size={20} />
            </Pressable>
          ) : null}
        </View>
      ))}
      {q.options.length < MAX_OPTIONS ? <TextLink label="+ Adicionar resposta" onPress={() => setQ({ ...q, options: [...q.options, ""] })} /> : null}
      {problem ? <Body muted>{problem}</Body> : null}
      <ActionButton label="Salvar pergunta" variant="primary" disabled={problem !== null} onPress={() => onSave({ ...q, prompt: q.prompt.trim(), options: q.options.map((o) => o.trim()) })} />
      <ActionButton label="Remover pergunta" variant="danger" onPress={onRemove} />
      <TextLink label="Cancelar" onPress={onCancel} />
    </Card>
  );
}

/** 02. Protocolos: perguntas da formação com gabarito; publicar cria uma nova versão. */
export function ProtocolsTab() {
  const p = usePalette();
  const [current, setCurrent] = useState<StaffProtocol | null | undefined>(undefined);
  const [modules, setModules] = useState<DraftModule[]>([]);
  const [moduleId, setModuleId] = useState<string>("");
  const [editing, setEditing] = useState<DraftQuestion | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    try {
      const protocol = await researchRepository.protocol();
      setCurrent(protocol);
      setModules(protocol?.modules ?? []);
      setModuleId((id) => id || protocol?.modules[0]?.id || "");
      setError(null);
    } catch {
      setCurrent(null);
      setError("Não foi possível carregar o protocolo.");
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const changed = current ? JSON.stringify(current.modules) !== JSON.stringify(modules) : false;
  const publish = useGuardedAction(async () => {
    if (!current) return;
    const ok = await confirmDialog({
      title: `Publicar a versão ${current.version + 1}?`,
      message: `Os estabelecimentos serão avisados e terão ${current.graceDays} dias para refazer a formação.`,
      confirmLabel: "Publicar",
    });
    if (!ok) return;
    try {
      await researchRepository.publish(current, modules, note);
      setNotice(`Versão ${current.version + 1} publicada.`);
      setNote("");
      await load();
    } catch {
      setError("Não foi possível publicar. Confira as perguntas e tente de novo.");
    }
  });

  if (current === undefined) return <Body muted>Carregando…</Body>;
  const module = modules.find((m) => m.id === moduleId);
  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Protocolo & perguntas</Text>
      {current ? <Body muted>Versão {current.version} publicada em {new Date(current.publishedAt).toLocaleDateString("pt-BR")}.</Body> : null}
      <ErrorText>{error}</ErrorText>
      {notice ? <Body>{notice}</Body> : null}
      <Chips items={modules.map((m, i) => ({ id: m.id, label: `Módulo ${i + 1}` }))} value={moduleId} onChange={(id) => { setModuleId(id); setEditing(null); }} />
      {module ? (
        <>
          <SectionTitle>{module.title}</SectionTitle>
          {module.questions.map((q) =>
            editing?.id === q.id ? (
              <QuestionEditor
                key={q.id}
                initial={q}
                onSave={(nq) => { setModules(replaceQuestion(modules, module.id, nq)); setEditing(null); }}
                onRemove={() => { setModules(removeQuestion(modules, module.id, q.id)); setEditing(null); }}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <QuestionView key={q.id} q={q} onEdit={() => setEditing(q)} />
            ),
          )}
          {editing && !module.questions.some((q) => q.id === editing.id) ? (
            <QuestionEditor initial={editing} onSave={(nq) => { setModules(replaceQuestion(modules, module.id, nq)); setEditing(null); }} onRemove={() => setEditing(null)} onCancel={() => setEditing(null)} />
          ) : null}
          {!editing ? <ActionButton testID="nova-pergunta" label="+ Nova pergunta" variant="primary" onPress={() => setEditing({ id: nextQuestionId(module), prompt: "", options: ["", "", ""], answer: 0 })} /> : null}
        </>
      ) : null}
      {changed ? (
        <Card highlighted>
          <Body>Há mudanças não publicadas.</Body>
          <Field label="O que mudou (aparece para os estabelecimentos)" value={note} onChangeText={setNote} maxLength={300} multiline />
          <ActionButton label={`Publicar versão ${(current?.version ?? 0) + 1}`} variant="primary" busy={publish.isRunning} busyLabel="Publicando…" onPress={() => void publish.trigger()} />
          <TextLink label="Descartar mudanças" onPress={() => setModules(current?.modules ?? [])} />
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.title, fontWeight: "800", letterSpacing: -0.3 },
  hint: { fontSize: 13 },
  prompt: { fontSize: 17, fontWeight: "800" },
  option: { flexDirection: "row", gap: spacing.xs, borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, alignItems: "flex-start" },
  optionText: { fontSize: 15 },
  tag: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5, marginTop: 2 },
  grow: { flex: 1 },
  editRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
});
