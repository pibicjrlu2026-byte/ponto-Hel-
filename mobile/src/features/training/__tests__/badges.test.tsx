import { act } from "react";
import { createRoot } from "test-renderer";
import { earnedModules, phaseBadge } from "../domain/badges";
import { advance, applyFeedback, selectOption, startFlow } from "../domain/flow";
import { BottomBar } from "../components/GameParts";
import { PhaseBadgeRow } from "../components/PhaseBadgeRow";
import { protocol } from "./fixtures";

describe("emblemas da formação", () => {
  it("cada lição conhecida tem a medalha e a frase do guia; lição nova usa o escudo", () => {
    expect(phaseBadge({ id: "acolher" })).toMatchObject({ icon: "hands", motto: "Acolher sem julgar." });
    expect(phaseBadge({ id: "sigilo" })).toMatchObject({ icon: "message", slug: "helo.badge.phase3.discreet.call" });
    expect(phaseBadge({ id: "rede" }).icon).toBe("shield");
    expect(phaseBadge({ id: "seguranca" }).icon).toBe("eye");
    expect(phaseBadge({ id: "inedita" })).toMatchObject({ icon: "shield", motto: "" });
  });

  it("a medalha da lição só vem quando todos os passos dela (e as repetições) ficam para trás", () => {
    let s = advance(startFlow(protocol));
    expect(earnedModules(s, 2)).toEqual([false, false]);
    s = applyFeedback(protocol, selectOption(s, 0), { correct: false, answer: 1 });
    s = advance(s);
    expect(earnedModules(s, 2)).toEqual([false, false]);
    s = applyFeedback(protocol, selectOption(s, 1), { correct: true, answer: 1 });
    s = advance(s);
    expect(earnedModules(s, 2)).toEqual([true, false]);
    expect(earnedModules({ ...s, phase: "result" }, 2)).toEqual([true, true]);
    expect(earnedModules({ ...s, phase: "overview" }, 2)).toEqual([false, false]);
  });

  it("mostra a coleção com rótulos de conquistada e bloqueada", async () => {
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<PhaseBadgeRow modules={protocol.modules} earned={[true, false]} />));
    const labels = root.container.queryAll((n) => typeof n.props.accessibilityLabel === "string" && n.props.accessibilityRole === "image").map((n) => n.props.accessibilityLabel);
    expect(labels).toEqual(["Acolher sem julgar: emblema conquistado", "Sigilo: emblema bloqueado"]);
  });

  it("a barra de correção anuncia a medalha nova e usa as frases do guia", async () => {
    const root = createRoot({ textComponentTypes: ["Text"] });
    const byId = (id: string) => root.container.queryAll((n) => n.props.testID === id);
    const base = { mode: "question" as const, streak: 1, rightAnswer: "b", canCheck: true, busy: false, last: false, onCheck: jest.fn(), onNext: jest.fn() };
    await act(async () => root.render(<BottomBar {...base} feedback={{ correct: true, answer: 1 }} earned={{ icon: "hands", title: "Acolher sem julgar" }} />));
    expect(byId("training-feedback")[0]!.props.children).toContain("Excelente decisão.");
    expect(byId("training-badge-earned")[0]!.props.accessibilityLabel).toBe("Emblema conquistado: Acolher sem julgar");

    await act(async () => root.render(<BottomBar {...base} feedback={{ correct: false, answer: 1 }} earned={{ icon: "hands", title: "x" }} />));
    expect(byId("training-feedback")[0]!.props.children).toBe("Cuidado.");
    expect(byId("training-badge-earned")).toHaveLength(0);
  });
});
