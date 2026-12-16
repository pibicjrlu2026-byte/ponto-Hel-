import { act } from "react";
import { createRoot } from "test-renderer";
import { getDoc } from "firebase/firestore";
import { AccountTour } from "@/features/onboarding/components/AccountTour";
import { accountSlides, tourVersion } from "@/features/onboarding/domain/tour";
import { accountTourDoneStore, TOUR_WAIT_MS } from "@/features/onboarding/domain/tourTurn";
import { MapTips } from "../components/MapTips";
import { MAP_TOUR } from "../components/MapTour";

const mockStore: Record<string, string> = {};
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (k: string) => mockStore[k] ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    mockStore[k] = v;
  }),
}));
jest.mock("firebase/firestore", () => ({ doc: jest.fn(), getDoc: jest.fn(), updateDoc: jest.fn(async () => undefined) }));
jest.mock("@/shared/firebase/client", () => ({ getFirebase: () => ({ db: {} }) }));
// O cartão "Coloque o app na tela inicial" só existe na versão web.
jest.mock("@/features/onboarding/components/InstallHint", () => jest.requireActual("@/features/onboarding/components/InstallHint.web"));
jest.mock("@/features/onboarding/hooks/AppModeContext", () => ({ useAppMode: () => ({ mode: "user" }) }));
let mockAuth: { user: { uid: string } | null; profile: { role: "user" } | null; profileChecked: boolean; admin: boolean };
jest.mock("@/features/auth/hooks/AuthProvider", () => ({ useAuth: () => mockAuth }));
jest.mock("@/features/team/hooks/useTeam", () => ({ useTeam: () => ({ team: false, known: true }) }));

const signedIn = (uid: string) => ({ user: { uid }, profile: { role: "user" as const }, profileChecked: true, admin: false });
const seenVersion = (version: string | null) => ({ exists: () => true, get: () => version }) as never;
const GUIDES = ["account-tour", "install-hint", "map-tour"];
const SLIDES = accountSlides("user").length;

async function render() {
  const root = createRoot({ textComponentTypes: ["Text"] });
  // As dicas antes do tour, como na tela: a ordem não pode depender de quem monta primeiro.
  const draw = () =>
    act(async () =>
      root.render(
        <>
          <MapTips />
          <AccountTour />
        </>,
      ),
    );
  await draw();
  const guides = () => GUIDES.filter((id) => root.container.queryAll((n) => n.props.testID === id).length > 0);
  const press = (id: string) => act(async () => root.container.queryAll((n) => n.props.testID === id && typeof n.props.onClick === "function")[0]!.props.onClick({ nativeEvent: {} }));
  return { draw, guides, press, unmount: () => act(() => root.unmount()) };
}

describe("um guia por vez no primeiro acesso", () => {
  const realNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

  beforeEach(() => {
    jest.useFakeTimers();
    for (const k of Object.keys(mockStore)) delete mockStore[k];
    accountTourDoneStore.set(null);
    mockAuth = signedIn("u1");
    jest.mocked(getDoc).mockReset().mockResolvedValue(seenVersion(null));
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { userAgent: "Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36", platform: "Linux", maxTouchPoints: 5 },
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    if (realNavigator) Object.defineProperty(globalThis, "navigator", realNavigator);
    else Reflect.deleteProperty(globalThis, "navigator");
  });

  it("mostra boas-vindas, tela inicial e tour do mapa, nesta ordem", async () => {
    const { guides, press, unmount } = await render();
    for (let i = 0; i < SLIDES; i++) {
      expect(guides()).toEqual(["account-tour"]);
      // Quem lê devagar também não vê as dicas por cima.
      await act(async () => jest.advanceTimersByTime(TOUR_WAIT_MS * 2));
      expect(guides()).toEqual(["account-tour"]);
      await press("tour-next");
    }
    expect(guides()).toEqual(["install-hint"]);
    await press("install-hint-ok");
    for (let i = 0; i < MAP_TOUR.length; i++) {
      expect(guides()).toEqual(["map-tour"]);
      await press("map-tour-next");
    }
    expect(guides()).toEqual([]);
    unmount();
  });

  it("conta que já viu as boas-vindas vai direto para as dicas", async () => {
    jest.mocked(getDoc).mockResolvedValue(seenVersion(tourVersion("user")));
    const { guides, unmount } = await render();
    expect(guides()).toEqual(["install-hint"]);
    unmount();
  });

  it("sem conta, as dicas não esperam", async () => {
    mockAuth = { user: null, profile: null, profileChecked: false, admin: false };
    const { guides, unmount } = await render();
    expect(guides()).toEqual(["install-hint"]);
    unmount();
  });

  it("leitura do tour com erro não prende as dicas", async () => {
    jest.mocked(getDoc).mockRejectedValue(new Error("sem rede"));
    const { guides, unmount } = await render();
    expect(guides()).toEqual(["install-hint"]);
    unmount();
  });

  it("leitura sem resposta solta as dicas no prazo; se o tour chegar depois, elas dão lugar a ele", async () => {
    let answer!: (v: never) => void;
    jest.mocked(getDoc).mockReturnValue(new Promise<never>((resolve) => (answer = resolve)));
    const { guides, unmount } = await render();
    expect(guides()).toEqual([]);
    await act(async () => jest.advanceTimersByTime(TOUR_WAIT_MS));
    expect(guides()).toEqual(["install-hint"]);
    await act(async () => answer(seenVersion(null)));
    expect(guides()).toEqual(["account-tour"]);
    unmount();
  });

  it("perfil que nunca termina de carregar também não prende as dicas", async () => {
    mockAuth = { ...signedIn("u1"), profileChecked: false };
    const { guides, unmount } = await render();
    expect(guides()).toEqual([]);
    await act(async () => jest.advanceTimersByTime(TOUR_WAIT_MS));
    expect(guides()).toEqual(["install-hint"]);
    unmount();
  });

  it("outra conta no mesmo aparelho espera o próprio tour", async () => {
    jest.mocked(getDoc).mockResolvedValueOnce(seenVersion(tourVersion("user")));
    const { draw, guides, unmount } = await render();
    expect(guides()).toEqual(["install-hint"]);
    mockAuth = signedIn("u2");
    await draw();
    expect(guides()).toEqual(["account-tour"]);
    unmount();
  });
});
