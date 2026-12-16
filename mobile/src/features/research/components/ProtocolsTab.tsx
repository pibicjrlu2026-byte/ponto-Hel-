import { Check, ClipboardCheck, Layers3, X } from "lucide-react-native";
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
import {
  contentToText,
  MAX_OPTIONS,
  moduleProblem,
  newModule,
  nextQuestionId,
  protocolProblem,
  questionProblem,
  removeModule,
  removeQuestion,
  replaceModule,
  replaceQuestion,
  textToContent,
  type DraftModule,
  type DraftQuestion,
  type LibraryDraft,
  type LibraryEntry,
  type LibrarySummary,
} from "../domain/protocolDraft";
import { canLeave, setUnsaved } from "../domain/unsaved";
import { usePaged } from "@/shared/hooks/usePaged";
import { SkeletonList } from "@/shared/ui/LoadingState";
import { PaginationControl } from "@/shared/ui/PaginationControl";
import { ConfirmModal } from "@/shared/ui/ConfirmModal";
import { DEFAULT_TEXTS, protocolTexts, type ProtocolTexts } from "@/features/training/domain/badges";
import { fillBadges, TEXT_FIELDS, textsProblem } from "@/features/training/domain/suggestions";
import { Enter } from "@/shared/ui/motion";
import { showToast } from "@/shared/ui/toast";
import { Chips } from "./Chips";
import { PublishDialog, publishLabel } from "./PublishDialog";
import { BadgeEditor, TextsEditor } from "./ProtocolLook";

function QuestionView({ q, onEdit }: { q: DraftQuestion; onEdit: () => void }) {
  const p = usePalette();
  return (
    <Card raised>
      <Text style={[styles.hint, { color: p.muted }]}>Pergunta do teste para colaboradores:</Text>
      <Text style={[styles.prompt, { color: p.text }]}>{q.prompt}</Text>
      {q.options.map((o, i) => {
        const right = i === q.answer;
        return (
          <View key={i} style={[styles.option, { backgroundColor: right ? p.successSurface : p.dangerSurface, borderColor: right ? p.successBorder : p.dangerBorder }]}>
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
      <ActionButton
        label="Remover pergunta"
        variant="danger"
        onPress={() => void confirmDialog({ title: "Remover esta pergunta?", message: "Ela sai do teste quando você salvar o protocolo.", confirmLabel: "Remover" }).then((yes) => yes && onRemove())}
      />
      <TextLink label="Cancelar" onPress={onCancel} />
    </Card>
  );
}

/** 02. Protocolos: cadastrar, editar, publicar e relançar. Vários podem estar no ar ao mesmo tempo. */
export function ProtocolsTab() {
  const [openId, setOpenId] = useState<string | null>(null);
  return openId ? <ProtocolEditor id={openId} onBack={() => setOpenId(null)} /> : <ProtocolList onOpen={setOpenId} />;
}

function Tag({ label, tone }: { label: string; tone: "success" | "warning" | "info" }) {
  const p = usePalette();
  return (
    <View style={[styles.tagPill, { backgroundColor: p[`${tone}Surface`] }]}>
      <Text style={[styles.tagText, { color: p[tone] }]}>{label}</Text>
    </View>
  );
}

/** Situação do protocolo: no ar (e em que versão), com mudança ainda não relançada, ou só rascunho. */
function StatusTags({ entry }: { entry: Pick<LibrarySummary, "publishedVersion" | "changed"> }) {
  return (
    <>
      {entry.publishedVersion === null ? <Tag label="RASCUNHO" tone="info" /> : <Tag label={`NO AR · v${entry.publishedVersion}`} tone="success" />}
      {entry.changed ? <Tag label="MUDANÇAS NÃO PUBLICADAS" tone="warning" /> : null}
    </>
  );
}

const NO_PROTOCOLS: LibrarySummary[] = [];

function ProtocolList({ onOpen }: { onOpen: (id: string) => void }) {
  const p = usePalette();
  const [list, setList] = useState<LibrarySummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [publishing, setPublishing] = useState<LibrarySummary | null>(null);
  const [name, setName] = useState("");
  const [from, setFrom] = useState<string>("blank");

  const paged = usePaged(list ?? NO_PROTOCOLS);

  const load = async () => {
    try {
      setList(await researchRepository.protocols());
      setError(null);
    } catch {
      setList([]);
      setError("Não foi possível carregar os protocolos.");
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const create = useGuardedAction(async () => {
    try {
      const entry = await researchRepository.createProtocol(name.trim(), from === "blank" ? undefined : from);
      setCreating(false);
      setName("");
      onOpen(entry.id);
    } catch {
      setError("Não foi possível criar o protocolo.");
    }
  });

  if (list === null) return <SkeletonList rows={3} testID="protocols-skeleton" />;
  const standard = list.find((e) => e.isDefault);
  return (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Protocolos</Text>
      <Body muted>Os pontos de acolhimento precisam fazer todos os protocolos que estão no ar, sempre na última versão. Relançar cria uma versão nova.</Body>
      <ErrorText>{error}</ErrorText>
      {paged.items.map((e) => (
        <Card key={e.id} raised highlighted={e.publishedVersion !== null}>
          <View style={styles.row}>
            <Text style={[styles.cardTitle, { color: p.text }]}>{e.name}</Text>
            <StatusTags entry={e} />
            {!e.complete ? <Tag label="INCOMPLETO" tone="warning" /> : null}
          </View>
          {e.description ? <Body muted>{e.description}</Body> : null}
          <View style={styles.protocolStats}>
            <View style={[styles.protocolStat, { backgroundColor: p.surface }]}>
              <Layers3 color={p.info} size={16} />
              <Text style={[styles.protocolStatText, { color: p.text }]}>{`${e.modules} ${e.modules === 1 ? "módulo" : "módulos"}`}</Text>
            </View>
            <View style={[styles.protocolStat, { backgroundColor: p.surface }]}>
              <ClipboardCheck color={p.info} size={16} />
              <Text style={[styles.protocolStatText, { color: p.text }]}>{`${e.questions} ${e.questions === 1 ? "pergunta" : "perguntas"}`}</Text>
            </View>
          </View>
          <ActionButton testID={`protocolo-abrir-${e.id}`} label="Abrir e editar" onPress={() => onOpen(e.id)} />
          {e.complete ? <ActionButton testID={`protocolo-relancar-${e.id}`} label={publishLabel(e)} variant="primary" onPress={() => setPublishing(e)} /> : null}
        </Card>
      ))}
      <PaginationControl page={paged.page} pages={paged.pages} onChange={paged.setPage} />
      {creating ? (
        <Card highlighted>
          <Field testID="protocolo-nome" label="Nome do novo protocolo" value={name} onChangeText={setName} maxLength={80} />
          <Body>Começar de:</Body>
          <Chips items={[{ id: "blank", label: "Em branco" }, ...(standard ? [{ id: standard.id, label: `Cópia de ${standard.name}` }] : [])]} value={from} onChange={setFrom} />
          <ActionButton testID="protocolo-criar" label="Cadastrar protocolo" variant="primary" disabled={!name.trim()} busy={create.isRunning} busyLabel="Criando…" onPress={() => void create.trigger()} />
          <TextLink label="Cancelar" onPress={() => setCreating(false)} />
        </Card>
      ) : (
        <ActionButton testID="protocolo-novo" label="+ Cadastrar protocolo" variant="primary" onPress={() => setCreating(true)} />
      )}
      {publishing ? (
        <PublishDialog
          entry={publishing}
          onDone={() => {
            setPublishing(null);
            void load();
          }}
          onClose={() => setPublishing(null)}
        />
      ) : null}
    </>
  );
}

type Confirm = "publish" | "retire" | "delete-protocol" | "delete-module" | null;

function ProtocolEditor({ id, onBack }: { id: string; onBack: () => void }) {
  const p = usePalette();
  const [entry, setEntry] = useState<LibraryEntry | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [modules, setModules] = useState<DraftModule[]>([]);
  const [texts, setTexts] = useState<ProtocolTexts>(DEFAULT_TEXTS);
  const [moduleId, setModuleId] = useState("");
  const [editing, setEditing] = useState<DraftQuestion | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [error, setError] = useState<string | null>(null);

  const apply = (e: LibraryEntry) => {
    setEntry(e);
    setName(e.name);
    setDescription(e.description);
    setModules(e.draft.modules);
    setTexts(protocolTexts(e.draft));
    setModuleId((cur) => (e.draft.modules.some((m) => m.id === cur) ? cur : (e.draft.modules[0]?.id ?? "")));
  };
  useEffect(() => {
    researchRepository.protocolEntry(id).then(apply, () => {
      setEntry(null);
      setError("Não foi possível abrir o protocolo.");
    });
  }, [id]);

  // Módulo sem emblema ganha o recomendado ao salvar: o que aparece na tela é o que vai para o servidor.
  const complete = fillBadges(modules);
  const saved = entry?.draft;
  const recommended = saved ? saved.modules.some((m) => !m.badge) || !saved.texts : false;
  const dirty =
    entry && saved
      ? name !== entry.name || description !== entry.description || JSON.stringify(complete) !== JSON.stringify(saved.modules) || TEXT_FIELDS.some((f) => texts[f.key] !== saved.texts?.[f.key])
      : false;
  const draft = (): LibraryDraft => ({ reviewNote: null, modules: complete, texts });

  const unsaved = dirty || editing !== null;
  useEffect(() => {
    setUnsaved(unsaved);
    return () => setUnsaved(false);
  }, [unsaved]);
  const back = async () => {
    if (await canLeave()) onBack();
  };
  /** Trocar de módulo fecha a pergunta aberta: pergunta antes de jogar fora. */
  const closeQuestion = async () => {
    if (!editing) return true;
    const ok = await confirmDialog({ title: "Fechar a pergunta?", message: "O que você escreveu nela e não salvou será perdido.", confirmLabel: "Fechar", cancelLabel: "Continuar editando" });
    if (ok) setEditing(null);
    return ok;
  };

  const saveDraft = async () => apply(await researchRepository.saveProtocol(id, { name: name.trim(), description: description.trim(), draft: draft() }));
  const save = useGuardedAction(async () => {
    try {
      await saveDraft();
      showToast("Rascunho salvo.");
      setError(null);
    } catch {
      setError("Não foi possível salvar. Confira os campos e tente de novo.");
    }
  });

  const published = () => {
    setConfirm(null);
    setError(null);
    researchRepository.protocolEntry(id).then(apply, () => setError("Publicado. Abra de novo para ver a versão."));
  };

  const retire = useGuardedAction(async () => {
    try {
      await researchRepository.retireProtocol(id);
      showToast("Protocolo fora do ar.");
      published();
    } catch {
      setConfirm(null);
      setError("Não foi possível tirar o protocolo do ar.");
    }
  });

  const remove = useGuardedAction(async () => {
    try {
      await researchRepository.deleteProtocol(id);
      onBack();
    } catch {
      setConfirm(null);
      setError("Não foi possível apagar o protocolo.");
    }
  });

  if (entry === undefined) return <SkeletonList rows={3} />;
  if (entry === null)
    return (
      <>
        <TextLink label="‹ Protocolos" onPress={onBack} />
        <ErrorText>{error}</ErrorText>
      </>
    );

  const live = entry.publishedVersion !== null;
  const module = modules.find((m) => m.id === moduleId);
  const textGap = textsProblem(texts);
  const blocking = protocolProblem(modules) ?? textGap;
  const setModule = (m: DraftModule) => setModules(replaceModule(modules, m));
  return (
    <>
      <TextLink testID="protocolo-voltar" label="‹ Protocolos" onPress={() => void back()} />
      <View style={styles.row}>
        <Text accessibilityRole="header" style={[styles.title, styles.grow, { color: p.text }]}>{entry.name}</Text>
        <StatusTags entry={entry} />
      </View>
      <ErrorText>{error}</ErrorText>
      <Field label="Nome do protocolo" value={name} onChangeText={setName} maxLength={80} />
      <Field label="Descrição (só a equipe vê)" value={description} onChangeText={setDescription} maxLength={300} multiline />

      <SectionTitle>Módulos</SectionTitle>
      <Chips items={modules.map((m, i) => ({ id: m.id, label: `${i + 1}. ${m.title}` }))} value={moduleId} onChange={(mid) => void closeQuestion().then((ok) => ok && setModuleId(mid))} />
      <ActionButton
        testID="modulo-novo"
        label="+ Novo módulo"
        onPress={() => void closeQuestion().then((ok) => {
          if (!ok) return;
          const m = newModule(modules);
          setModules([...modules, m]);
          setModuleId(m.id);
        })}
      />
      {module ? (
        <>
          <Card raised>
            <Field testID="modulo-titulo" label="Título do módulo" value={module.title} onChangeText={(title) => setModule({ ...module, title })} maxLength={120} />
            <Field label="Resumo (uma frase)" value={module.summary} onChangeText={(summary) => setModule({ ...module, summary })} maxLength={400} multiline />
            <Field
              label="Conteúdo (deixe uma linha em branco entre os parágrafos)"
              value={contentToText(module.content)}
              onChangeText={(t) => setModule({ ...module, content: t.trim() ? t.split(/\n\s*\n/) : [] })}
              onBlur={() => setModule({ ...module, content: textToContent(contentToText(module.content)) })}
              multiline
            />
            {moduleProblem(module) ? <Tag label={moduleProblem(module)!} tone="warning" /> : null}
            <ActionButton testID="modulo-apagar" label="Apagar este módulo" variant="danger" onPress={() => setConfirm("delete-module")} />
          </Card>
          <Enter key={module.id}>
            <BadgeEditor module={complete.find((m) => m.id === module.id)!} others={complete.filter((m) => m.id !== module.id)} onChange={(badge) => setModule({ ...module, badge })} />
          </Enter>
          <SectionTitle>{`Perguntas do módulo (${module.questions.length})`}</SectionTitle>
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
      ) : (
        <Body muted>Nenhum módulo ainda. Toque em "+ Novo módulo".</Body>
      )}

      <SectionTitle>Textos e selo</SectionTitle>
      <Body muted>O que o ponto lê durante a formação e ao terminar.</Body>
      <TextsEditor texts={texts} defaults={DEFAULT_TEXTS} onChange={setTexts} />

      <SectionTitle>Salvar e publicar</SectionTitle>
      {recommended ? <Body muted>O sistema já recomendou os emblemas e os textos que faltavam. Confira e salve.</Body> : null}
      {dirty ? <ActionButton testID="protocolo-salvar" label="Salvar rascunho" variant="primary" disabled={textGap !== null || editing !== null} busy={save.isRunning} busyLabel="Salvando…" onPress={() => void save.trigger()} /> : editing ? null : <Body muted>Tudo salvo.</Body>}
      {editing ? <Body muted>Há uma pergunta aberta. Salve ou cancele a pergunta antes de salvar o protocolo.</Body> : null}
      {blocking ? <Body muted>{`Para publicar: ${blocking}`}</Body> : null}
      <ActionButton
        testID="protocolo-publicar"
        label={publishLabel(entry)}
        variant="primary"
        disabled={blocking !== null || editing !== null}
        onPress={() => setConfirm("publish")}
      />
      {!entry.isDefault && live ? <ActionButton testID="protocolo-retirar" label="Tirar do ar" variant="danger" onPress={() => setConfirm("retire")} /> : null}
      {!entry.isDefault && !live ? <ActionButton testID="protocolo-apagar" label="Apagar protocolo" variant="danger" onPress={() => setConfirm("delete-protocol")} /> : null}

      {confirm === "publish" ? <PublishDialog entry={{ ...entry, name: name.trim() }} before={dirty ? saveDraft : undefined} onDone={published} onClose={() => setConfirm(null)} /> : null}
      <ConfirmModal
        testID="confirmar-retirar"
        visible={confirm === "retire"}
        tone="danger"
        title="Tirar este protocolo do ar?"
        message="Os pontos de acolhimento deixam de precisar fazer este protocolo. O que já foi concluído continua no histórico deles, e você pode publicar de novo depois."
        confirmLabel="Tirar do ar"
        busy={retire.isRunning}
        busyLabel="Tirando…"
        onConfirm={() => void retire.trigger()}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmModal
        testID="confirmar-apagar-protocolo"
        visible={confirm === "delete-protocol"}
        tone="danger"
        title="Apagar este protocolo?"
        message={`"${entry.name}" e todos os módulos e perguntas dele serão apagados. Não dá para desfazer.`}
        confirmLabel="Apagar protocolo"
        busy={remove.isRunning}
        busyLabel="Apagando…"
        onConfirm={() => void remove.trigger()}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmModal
        testID="confirmar-apagar-modulo"
        visible={confirm === "delete-module" && Boolean(module)}
        tone="danger"
        title="Apagar este módulo?"
        message={module ? `"${module.title}" e as ${module.questions.length} perguntas dele saem do protocolo quando você salvar.` : undefined}
        confirmLabel="Apagar módulo"
        onConfirm={() => {
          if (module) {
            const rest = removeModule(modules, module.id);
            setModules(rest);
            setModuleId(rest[0]?.id ?? "");
          }
          setConfirm(null);
        }}
        onCancel={() => setConfirm(null)}
      />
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
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs },
  cardTitle: { fontSize: 18, fontWeight: "800", flexShrink: 1 },
  tagPill: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3, alignSelf: "flex-start" },
  tagText: { fontSize: 12, fontWeight: "800", letterSpacing: 0.4 },
  protocolStats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  protocolStat: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: spacing.xs, borderRadius: radius.pill, paddingHorizontal: spacing.sm },
  protocolStatText: { fontSize: 13, fontWeight: "700" },
  editRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
});
