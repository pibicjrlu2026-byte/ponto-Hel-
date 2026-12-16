import { act } from "react";
import { Vibration } from "react-native";
import { createRoot, type TestInstance } from "test-renderer";
import type { AlertsRepository, TrailFix } from "../data/alertsRepository";
import { IncomingAlertCard } from "../components/IncomingAlertCard";
import type { IncomingAlert } from "../domain/types";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/features/safetyCode/data/safetyCodeApi", () => ({
  fetchSafetyCode: jest.fn(async () => ({ code: "4821", previousCode: null, previousExpiresInS: 0, expiresInS: 600, rotatesEveryS: 1800 })),
}));

const POINT = { latitude: -9.56, longitude: -35.78 };
/** ~0,0009° de latitude ≈ 100 m. */
const north = (meters: number) => ({ coords: { latitude: POINT.latitude + meters / 111_000, longitude: POINT.longitude }, recordedAt: Date.now() });

function textOf(node: TestInstance): string {
  return node.children.map((c) => (typeof c === "string" ? c : textOf(c))).join("");
}

function fakeRepo() {
  let push: (fix: TrailFix | null) => void = () => undefined;
  const repo: AlertsRepository = {
    send: jest.fn(),
    cancelOwn: jest.fn(),
    watchIncoming: jest.fn(() => () => undefined),
    acknowledge: jest.fn(),
    watchStatus: jest.fn(() => () => undefined),
    markArrived: jest.fn(),
    close: jest.fn(),
    watchLatestFix: jest.fn((_id, onChange) => {
      push = onChange;
      return () => undefined;
    }),
    pointLocation: jest.fn(async () => POINT),
  };
  return { repo, move: (fix: TrailFix) => act(async () => push(fix)) };
}

const alert = (over: Partial<IncomingAlert> = {}): IncomingAlert => ({
  id: "k1_loja",
  fromName: null,
  toType: "company",
  toUid: "loja",
  lat: null,
  lng: null,
  status: "open",
  outcome: null,
  outcomeType: null,
  closedBySender: false,
  createdAt: new Date(),
  ...over,
});

const mounted: { unmount(): void }[] = [];
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));

async function render(element: React.ReactElement) {
  const root = createRoot({ textComponentTypes: ["Text"] });
  mounted.push(root);
  await act(async () => root.render(element));
  lastRoot = root;
  return () => root.container.queryAll((n) => n.type === "Text").map(textOf).join("\n");
}
let lastRoot: ReturnType<typeof createRoot> | null = null;
const howToHelpButton = () => lastRoot!.container.queryAll((n) => n.props.testID === "how-to-help" && typeof n.props.onClick === "function")[0];

const press = (id: string) => act(async () => lastRoot!.container.queryAll((n) => n.props.testID === id && typeof n.props.onClick === "function")[0]!.props.onClick({ nativeEvent: {} }));

describe("etapas do acolhimento no ponto", () => {
  it("novo: confirma o recebimento", async () => {
    const { repo } = fakeRepo();
    const text = await render(<IncomingAlertCard alert={alert()} repo={repo} />);
    expect(text()).toContain("Confirmar recebimento e preparar sala");
    await press("confirmar-recebimento");
    expect(repo.acknowledge).toHaveBeenCalledWith("k1_loja");
  });
  it("acompanhando: checklist e registrar a chegada", async () => {
    const { repo } = fakeRepo();
    const text = await render(<IncomingAlertCard alert={alert({ status: "acknowledged" })} repo={repo} />);
    expect(text()).toContain("Acompanhando a chegada");
    expect(text()).toContain("Sala reservada e discreta pronta");
    await press("registrar-chegada");
    expect(repo.markArrived).toHaveBeenCalledWith("k1_loja");
  });
  it("acolhendo: protocolo, concluir e 190", async () => {
    const { repo } = fakeRepo();
    const text = await render(<IncomingAlertCard alert={alert({ status: "acknowledged", arrivedAt: new Date() })} repo={repo} />);
    expect(text()).toContain("Acolhimento em curso");
    expect(text()).toContain("Protocolo de acolhimento");
    expect(text()).toContain("Concluir acolhimento");
    expect(text()).toContain("Suporte de emergência 190");
  });
});

describe("alerta recebido pelo estabelecimento", () => {
  it("não mostra o nome e mostra o código de segurança", async () => {
    const { repo } = fakeRepo();
    const text = await render(<IncomingAlertCard alert={alert({ fromName: "Ana Souza" })} repo={repo} />);
    expect(text()).toContain("Novo alerta de acolhimento");
    expect(text()).not.toMatch(/Ana/);
    expect(text()).toContain("48 21");
  });

  it("abre o cartão \"Como atender\" em um toque (issue #109)", async () => {
    const { repo } = fakeRepo();
    await render(<IncomingAlertCard alert={alert()} repo={repo} />);
    await act(async () => howToHelpButton()!.props.onClick({ nativeEvent: {} }));
    expect(mockPush).toHaveBeenCalledWith("/como-atender");
  });

  it("mostra a distância e vibra ao entrar no raio de 150 m e ao chegar", async () => {
    const vibrate = jest.spyOn(Vibration, "vibrate").mockImplementation(() => undefined);
    const { repo, move } = fakeRepo();
    const text = await render(<IncomingAlertCard alert={alert()} repo={repo} />);
    await move(north(500));
    expect(text()).toMatch(/A 50\d m, cerca de 6 min a pé/);
    expect(vibrate).not.toHaveBeenCalled();
    await move(north(120));
    expect(text()).toMatch(/Está chegando/);
    expect(vibrate).toHaveBeenCalledTimes(1);
    await move(north(10));
    expect(text()).toContain("Ela chegou ao ponto.");
    expect(vibrate).toHaveBeenCalledTimes(2);
    vibrate.mockRestore();
  });

  it("alerta cancelado por ela: sem \"Ver onde ela está\" nem código (issue #146)", async () => {
    const { repo } = fakeRepo();
    const text = await render(<IncomingAlertCard alert={alert({ status: "closed", closedBySender: true, lat: -9.5, lng: -35.7 })} repo={repo} />);
    expect(text()).toContain("Ela encerrou o alerta");
    expect(text()).not.toContain("Ver onde ela está");
    expect(text()).not.toContain("Código de segurança");
    expect(repo.watchLatestFix).not.toHaveBeenCalled();
  });

  it("mostra \"Ver onde ela está\" só enquanto o alerta está aberto", async () => {
    const open = fakeRepo();
    const aberto = await render(<IncomingAlertCard alert={alert({ id: "k2_loja", lat: -9.5, lng: -35.7 })} repo={open.repo} />);
    expect(aberto()).toContain("Ver onde ela está");
    const closed = fakeRepo();
    const fechado = await render(<IncomingAlertCard alert={alert({ id: "k3_loja", status: "closed", outcomeType: "acolhida", lat: -9.5, lng: -35.7 })} repo={closed.repo} />);
    expect(fechado()).not.toContain("Ver onde ela está");
    expect(fechado()).toContain("Acolhida no local");
  });

  it("não acompanha alerta encerrado nem alerta de contato", async () => {
    const closed = fakeRepo();
    await render(<IncomingAlertCard alert={alert({ status: "closed", outcomeType: "acolhida" })} repo={closed.repo} />);
    expect(closed.repo.watchLatestFix).not.toHaveBeenCalled();
    const contact = fakeRepo();
    const text = await render(<IncomingAlertCard alert={alert({ toType: "contact", toUid: "bia", fromName: "Ana" })} repo={contact.repo} />);
    expect(contact.repo.watchLatestFix).not.toHaveBeenCalled();
    expect(text()).toContain("Ana pediu ajuda");
    expect(text()).not.toContain("Código de segurança");
    expect(howToHelpButton()).toBeUndefined();
  });
});
