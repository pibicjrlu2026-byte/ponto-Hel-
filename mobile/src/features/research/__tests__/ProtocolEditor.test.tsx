import { act } from "react";
import { createRoot } from "test-renderer";
import { toastStore } from "@/shared/ui/toast";
import { ProtocolsTab } from "../components/ProtocolsTab";
import type { LibraryDraft } from "../domain/protocolDraft";

const entry = { id: "p1", name: "Novo", description: "", isDefault: false, publishedVersion: null, updatedAt: "", draft: { graceDays: 30, reviewNote: null, modules: [{ id: "m1", title: "Escuta ativa", summary: "Resumo", content: ["Texto"], questions: [{ id: "q1", prompt: "?", options: ["a", "b"], answer: 0 }] }] } };
const mockSave = jest.fn(async (_id: string, input: { draft: LibraryDraft }) => ({ ...entry, draft: input.draft }));
jest.mock("../data/researchRepository", () => ({
  researchRepository: {
    protocols: async () => [{ ...entry, modules: 1, questions: 1, complete: true }],
    protocolEntry: async () => entry,
    saveProtocol: (id: string, input: { draft: LibraryDraft }) => mockSave(id, input),
  },
}));
jest.mock("@/shared/hooks/useGuardedAction", () => ({ useGuardedAction: <A extends unknown[]>(fn: (...args: A) => Promise<unknown>) => ({ trigger: fn, isRunning: false }) }));

describe("editor de protocolos: emblemas e textos", () => {
  it("abre com o recomendado, deixa trocar e salva tudo", async () => {
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<ProtocolsTab />));
    const node = (id: string, prop: string) => root.container.queryAll((n) => n.props.testID === id && typeof n.props[prop] === "function")[0]!;
    const press = (id: string) => act(async () => node(id, "onClick").props.onClick({ nativeEvent: {}, stopPropagation: () => undefined }));
    await press("protocolo-abrir-p1");
    expect(node("emblema-ear", "onClick").props.accessibilityState).toMatchObject({ checked: true });
    await press("emblema-phone");
    await act(async () => node("texto-right", "onChangeText").props.onChangeText("Isso mesmo!"));
    await press("protocolo-salvar");
    const { draft } = mockSave.mock.calls[0]![1];
    expect(draft.modules[0]!.badge).toEqual({ icon: "phone", motto: "Ligar na hora certa faz diferença." });
    expect(draft.texts).toMatchObject({ right: "Isso mesmo!", wrong: "Cuidado." });
    expect(toastStore.current()?.text).toBe("Rascunho salvo.");
    expect(root.container.queryAll((n) => n.props.testID === "protocolo-salvar")).toHaveLength(0);
    toastStore.dismiss();
    await act(async () => root.unmount());
  });
});
