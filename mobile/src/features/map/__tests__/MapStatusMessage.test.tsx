import { act } from "react";
import { createRoot, type TestInstance } from "test-renderer";
import { MapStatusMessage } from "../components/MapStatusMessage";

const texts = (root: ReturnType<typeof createRoot>) =>
  root.container.queryAll((n: TestInstance) => typeof n.props.children === "string").map((n) => n.props.children as string);

const point = { id: "p1", name: "Padaria", activity: null, address: null, hours: null, schedule: null, phone: null, latitude: -9.6, longitude: -35.7, training: null };
const now = () => new Date(2026, 11, 9, 18, 0).getTime();

function render(props: Partial<Parameters<typeof MapStatusMessage>[0]>) {
  const root = createRoot();
  act(() =>
    root.render(
      <MapStatusMessage
        location={{ status: "ready", coords: { latitude: -9.6, longitude: -35.7 } }}
        points={{ status: "ready", points: [point] }}
        onRetryLocation={() => undefined}
        onRetryPoints={() => undefined}
        now={now}
        {...props}
      />,
    ),
  );
  return root;
}

describe("aviso do mapa sem internet (issue #75)", () => {
  it("com a lista nova não mostra nada", () => {
    expect(texts(render({}))).toEqual([]);
  });
  it("com a lista guardada diz que está sem conexão e de quando é a lista", () => {
    const root = render({ points: { status: "ready", points: [point], offlineSince: new Date(2026, 11, 9, 14, 30).getTime() } });
    expect(texts(root)).toContain("Sem conexão. Lista de pontos de hoje às 14:30.");
    expect(texts(root)).toContain("Atualizar a lista");
  });
  it("junto com o aviso da localização", () => {
    const root = render({ location: { status: "unavailable" }, points: { status: "ready", points: [point], offlineSince: now() } });
    expect(texts(root)).toEqual(expect.arrayContaining(["Sem conexão. Lista de pontos de hoje às 18:00.", "Não foi possível obter a localização."]));
  });
});
