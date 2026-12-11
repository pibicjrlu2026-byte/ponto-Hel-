import { act } from "react";
import { createRoot, type TestInstance } from "test-renderer";
import { MapTour, MAP_TOUR } from "../components/MapTour";

const store: Record<string, string> = {};
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (k: string) => store[k] ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    store[k] = v;
  }),
}));

function textOf(node: TestInstance): string {
  return node.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
}

async function render() {
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<MapTour />));
  const texts = () => root.container.queryAll((n) => n.type === "Text").map(textOf);
  const press = (id: string) => act(async () => root.container.queryAll((n) => n.props.testID === id && typeof n.props.onClick === "function")[0]!.props.onClick({ nativeEvent: {} }));
  return { root, texts, press };
}

describe("tour do mapa na primeira vez", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
  });

  it("passa pelos três cartões e grava que já viu", async () => {
    const { root, texts, press } = await render();
    expect(texts()).toContain(MAP_TOUR[0]!.title);
    await press("map-tour-next");
    expect(texts()).toContain(MAP_TOUR[1]!.title);
    await press("map-tour-next");
    expect(texts()).toContain("Entendi");
    await press("map-tour-next");
    expect(texts()).not.toContain(MAP_TOUR[2]!.title);
    expect(store["tips.v1.mapTour"]).toBe("1");
    act(() => root.unmount());
  });

  it("Pular encerra na hora", async () => {
    const { root, texts, press } = await render();
    await press("map-tour-skip");
    expect(texts()).toEqual([]);
    act(() => root.unmount());
  });

  it("quem já viu não vê de novo", async () => {
    store["tips.v1.mapTour"] = "1";
    const { root, texts } = await render();
    expect(texts()).toEqual([]);
    act(() => root.unmount());
  });
});
