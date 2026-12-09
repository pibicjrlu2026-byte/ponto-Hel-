import { act } from "react";
import { createRoot, type TestInstance } from "test-renderer";
import type { SafePoint } from "@/features/points/domain/types";
import { PointsList } from "../components/PointsList";

function textOf(node: TestInstance): string {
  return node.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
}

const point = (over: Partial<SafePoint>): SafePoint => ({
  id: "p", name: "Ponto", activity: null, address: null, hours: null, phone: null, training: null, latitude: -9.56, longitude: -35.78, ...over,
});

const longe = point({ id: "longe", name: "Farmácia Longe", activity: "Farmácia", hours: "24h", latitude: -9.6 });
const perto = point({ id: "perto", name: "Padaria Perto", activity: "Padaria", hours: "horário comercial", latitude: -9.561 });
const me = { latitude: -9.56, longitude: -35.78 };

async function render(onChoose: (p: SafePoint) => void) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<PointsList visible points={[longe, perto]} me={me} onClose={() => undefined} onChoose={onChoose} />));
  const texts = () => root.container.queryAll((n) => n.type === "Text").map(textOf);
  const press = (match: (n: TestInstance) => boolean) => act(async () => root.container.queryAll((n) => match(n) && typeof n.props.onClick === "function")[0]!.props.onClick({ nativeEvent: {} }));
  return { root, texts, press };
}

describe("lista de pontos no mapa (issue #114)", () => {
  it("lista por distância, filtra por aberto agora e escolhe um ponto para a rota", async () => {
    const onChoose = jest.fn();
    const { root, texts, press } = await render(onChoose);
    const names = () => texts().filter((t) => t === longe.name || t === perto.name);
    expect(names()).toEqual(["Padaria Perto", "Farmácia Longe"]);
    expect(texts()).toContain("2 pontos, do mais perto ao mais longe.");
    expect(texts().join("\n")).toContain("Horário não informado");

    await press((n) => n.props.testID === "filter-open-now");
    expect(names()).toEqual(["Farmácia Longe"]);

    await press((n) => n.props.accessibilityLabel === "Escolher este ponto");
    expect(onChoose).toHaveBeenCalledWith(longe);
    act(() => root.unmount());
  });
});
