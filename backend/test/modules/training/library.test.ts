import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ManageProtocolLibrary, parseLibraryDraft, type LibraryEntry, type ProtocolLibraryRepository } from "../../../src/modules/training/library.js";
import type { PublishTarget } from "../../../src/modules/training/publishProtocolVersion.js";
import { publish, withoutAnswers, type ProtocolDraft } from "../../../src/modules/training/protocol.js";

const q = (id: string) => ({ id, prompt: "Pergunta?", options: ["Sim", "Não"], answer: 0 });
const mod = (id: string, questions = [q(`${id}-q1`)]) => ({ id, title: `Módulo ${id}`, summary: "Resumo", content: ["Texto"], questions });
const current = publish({ graceDays: 2, reviewNote: null, modules: [mod("m1")] }, { id: "padrao", name: "Formação básica", version: 2, publishedAt: 1000 });

function setup(staff = (uid: string) => uid === "ana") {
  const store = new Map<string, LibraryEntry>();
  const repo: ProtocolLibraryRepository = {
    list: async () => [...store.values()].map((e) => structuredClone(e)),
    get: async (id) => (store.has(id) ? structuredClone(store.get(id)!) : null),
    save: async (e) => void store.set(e.id, structuredClone(e)),
    remove: async (id) => void store.delete(id),
  };
  const published: ProtocolDraft[] = [];
  const live = new Map([[current.id, current]]);
  const targets: PublishTarget[] = [];
  const publisher = {
    execute: async (_uid: string, draft: ProtocolDraft, target: PublishTarget = {}) => {
      published.push(draft);
      targets.push(target);
      const id = target.protocolId!;
      const version = (live.get(id)?.version ?? 0) + 1;
      live.set(id, publish(draft, { id, name: target.name!, version, publishedAt: 5 }));
      return { version, contentHash: "x", publishedAt: 5, pointsToUpdate: 0, notified: 0 };
    },
  };
  const retirer = { execute: async (_uid: string, id: string) => void live.delete(id) };
  let n = 0;
  const lib = new ManageProtocolLibrary({ isAdmin: async (u) => staff(u) }, repo, { current: async () => current, published: async () => [...live.values()].map(withoutAnswers) }, publisher, retirer, { now: () => 2000 }, () => `p-${++n}`);
  return { lib, store, published, targets };
}

describe("biblioteca de protocolos", () => {
  it("o protocolo publicado aparece como padrão na primeira vez", async () => {
    const { lib } = setup();
    const list = await lib.list("ana");
    assert.equal(list.length, 1);
    assert.deepEqual([list[0]!.id, list[0]!.name, list[0]!.isDefault, list[0]!.publishedVersion, list[0]!.modules, list[0]!.questions, list[0]!.complete], ["padrao", "Protocolo padrão", true, 2, 1, 1, true]);
    assert.equal((await lib.get("ana", "padrao")).draft.modules[0]!.questions[0]!.answer, 0);
  });

  it("só a equipe lê ou muda", async () => {
    const { lib } = setup();
    await assert.rejects(lib.list("zoe"), { reason: "not_admin" });
    await assert.rejects(lib.create("zoe", { name: "X" }), { reason: "not_admin" });
  });

  it("cria vazio ou como cópia; edita módulos e perguntas; apaga", async () => {
    const { lib } = setup();
    const empty = await lib.create("ana", { name: "Novo" });
    assert.equal(empty.draft.modules.length, 0);
    const copy = await lib.create("ana", { name: "Cópia", copyFrom: "padrao" });
    assert.equal(copy.draft.modules[0]!.id, "m1");
    // Módulo novo ainda sem pergunta pode ser salvo.
    const edited = await lib.update("ana", copy.id, { draft: { modules: [mod("m1"), mod("m2", [])] } });
    assert.equal(edited.draft.modules.length, 2);
    assert.equal((await lib.list("ana")).find((e) => e.id === copy.id)!.complete, false);
    await lib.remove("ana", empty.id);
    assert.deepEqual((await lib.list("ana")).map((e) => e.id).sort(), ["p-2", "padrao"]);
  });

  it("não apaga o padrão nem salva pergunta incompleta", async () => {
    const { lib } = setup();
    await lib.list("ana");
    await assert.rejects(lib.remove("ana", "padrao"), { reason: "default_protocol" });
    await assert.rejects(lib.update("ana", "padrao", { draft: { modules: [mod("m1", [{ ...q("x"), options: ["só uma"] }])] } }), { reason: "incomplete_protocol" });
    await assert.rejects(lib.get("ana", "nao-existe"), { reason: "protocol_not_found" });
  });

  it("publica mais de um: o principal continua no ar; relançar é versão nova; incompleto não publica", async () => {
    const { lib, published, targets } = setup();
    const draft = await lib.create("ana", { name: "Primeiros socorros" });
    await assert.rejects(lib.publish("ana", draft.id, {}), { reason: "incomplete_protocol" });
    await lib.update("ana", draft.id, { draft: { modules: [mod("a"), mod("b")] } });
    assert.equal((await lib.publish("ana", draft.id, { reviewNote: "Novo tema", requestId: "r1", expectedVersion: null })).version, 1);
    assert.deepEqual([published[0]!.reviewNote, targets[0]], ["Novo tema", { protocolId: draft.id, name: "Primeiros socorros", requestId: "r1", expectedVersion: null }]);
    assert.deepEqual((await lib.list("ana")).map((e) => [e.id, e.publishedVersion, e.changed]), [["padrao", 2, false], [draft.id, 1, false]]);
    assert.equal((await lib.update("ana", draft.id, { draft: { modules: [mod("a")] } })).changed, true);
    assert.equal((await lib.publish("ana", draft.id, { expectedVersion: 1 })).version, 2);
    await assert.rejects(lib.remove("ana", draft.id), { reason: "default_protocol" });
    await lib.retire("ana", draft.id);
    assert.equal((await lib.get("ana", draft.id)).publishedVersion, null);
    await lib.remove("ana", draft.id);
  });

  it("rascunho: módulo precisa de id e título; pergunta precisa estar completa", () => {
    assert.ok(parseLibraryDraft({ modules: [] }));
    assert.equal(parseLibraryDraft({ modules: [{ id: "A B", title: "x", questions: [] }] }), null);
    assert.equal(parseLibraryDraft({ modules: [{ id: "m", title: "", questions: [] }] }), null);
    assert.equal(parseLibraryDraft({ modules: [mod("m"), mod("m")] }), null);
  });

  it("emblemas e textos: guarda, copia e publica; recusa ícone desconhecido, texto vazio ou longo", async () => {
    const { lib, published } = setup();
    const badge = { icon: "phone", motto: "Ligar também salva." };
    const texts = { sealTitle: "Ponto certificado", sealMotto: "Porto seguro.", right: "Isso!", rightDetail: "Boa escolha.", wrong: "Atenção.", wrongDetail: "Há risco.", passed: "Concluída.", failed: "Tente de novo." };
    const entry = await lib.create("ana", { name: "Novo" });
    const saved = await lib.update("ana", entry.id, { draft: { modules: [{ ...mod("m1"), badge }, mod("m2")], texts } });
    assert.deepEqual(saved.draft.modules[0]!.badge, badge);
    assert.equal("badge" in saved.draft.modules[1]!, false);
    assert.deepEqual((await lib.create("ana", { name: "Cópia", copyFrom: entry.id })).draft.texts, texts);
    await lib.publish("ana", entry.id, {});
    assert.deepEqual([published[0]!.modules[0]!.badge, published[0]!.texts], [badge, texts]);
    assert.equal(parseLibraryDraft({ modules: [{ ...mod("m1"), badge: { icon: "bomba", motto: "" } }] }), null);
    assert.equal(parseLibraryDraft({ modules: [{ ...mod("m1"), badge: { icon: "eye", motto: "x".repeat(81) } }] }), null);
    assert.equal(parseLibraryDraft({ modules: [mod("m1")], texts: { ...texts, right: " " } }), null);
    assert.equal(parseLibraryDraft({ modules: [mod("m1")], texts: { ...texts, right: "x".repeat(41) } }), null);
    assert.equal("texts" in parseLibraryDraft({ modules: [mod("m1")] })!, false);
  });
});
