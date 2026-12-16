import { act } from "react";
import { createRoot } from "test-renderer";
import { getDoc } from "firebase/firestore";
import { AccountTour } from "@/features/onboarding/components/AccountTour";
import { accountSlides } from "@/features/onboarding/domain/tour";
import { accountTourDoneStore } from "@/features/onboarding/domain/tourTurn";
import { PartnerHome } from "../components/PartnerHome";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(async () => null), setItemAsync: jest.fn(async () => undefined) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("firebase/firestore", () => ({ doc: jest.fn(), getDoc: jest.fn(), updateDoc: jest.fn(async () => undefined) }));
jest.mock("@/shared/firebase/client", () => ({ getFirebase: () => ({ db: {} }) }));
// O cartão "Coloque o app na tela inicial" só existe na versão web.
jest.mock("@/features/onboarding/components/InstallHint", () => jest.requireActual("@/features/onboarding/components/InstallHint.web"));
jest.mock("@/features/onboarding/hooks/AppModeContext", () => ({ useAppMode: () => ({ mode: "company" }) }));
const mockAuth = { user: { uid: "p1" }, profile: { role: "company", name: "Ponto" }, profileChecked: true, profileLoading: false, admin: false };
jest.mock("@/features/auth/hooks/AuthProvider", () => ({ useAuth: () => mockAuth }));
jest.mock("@/features/team/hooks/useTeam", () => ({ useTeam: () => ({ team: false, known: true }) }));
let mockPoint: { name: string; status: string } | null;
jest.mock("../hooks/useMyPoint", () => ({ useMyPoint: () => ({ uid: "p1", state: { status: "ready", point: mockPoint }, retry: jest.fn() }) }));
jest.mock("../hooks/useReviewSummary", () => ({ useReviewSummary: () => null }));
jest.mock("@/features/training/hooks/useTrainingStatus", () => ({ useTrainingStatus: () => ({ card: null, trainingState: null }) }));
jest.mock("@/features/alerts/hooks/useIncomingAlerts", () => ({ useIncomingAlerts: () => ({ alerts: [], loading: false, error: null, repo: {} }) }));
// Partes da tela que não entram neste teste.
jest.mock("@/features/account/components/AccountMenu", () => ({ AccountMenu: () => null }));
jest.mock("@/features/training/components/TrainingFlow", () => ({ TrainingFlow: () => null }));
jest.mock("@/features/alerts/components/IncomingAlertCard", () => ({ IncomingAlertCard: () => null }));
jest.mock("@/features/safetyCode/components/SafetyCodeCard", () => ({ SafetyCodeCard: () => null }));
jest.mock("../components/PartnerRequests", () => ({ PartnerRequests: () => null }));
jest.mock("../components/PartnerTabBar", () => ({ PartnerTabBar: () => null }));

describe("estabelecimento no primeiro acesso: um guia por vez", () => {
  const realNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

  beforeEach(() => {
    accountTourDoneStore.set(null);
    jest.mocked(getDoc).mockResolvedValue({ exists: () => true, get: () => null } as never);
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { userAgent: "Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36", platform: "Linux", maxTouchPoints: 5 },
    });
  });
  afterEach(() => {
    if (realNavigator) Object.defineProperty(globalThis, "navigator", realNavigator);
    else Reflect.deleteProperty(globalThis, "navigator");
  });

  it.each([
    ["sem cadastro do ponto", null],
    ["com ponto cadastrado", { name: "Ponto", status: "pendente" }],
  ])("%s: boas-vindas e só depois a tela inicial", async (_, point) => {
    mockPoint = point;
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () =>
      root.render(
        <>
          <PartnerHome />
          <AccountTour />
        </>,
      ),
    );
    const guides = () => ["account-tour", "install-hint"].filter((id) => root.container.queryAll((n) => n.props.testID === id).length > 0);
    const press = (id: string) => act(async () => root.container.queryAll((n) => n.props.testID === id && typeof n.props.onClick === "function")[0]!.props.onClick({ nativeEvent: {} }));
    for (let i = 0; i < accountSlides("company").length; i++) {
      expect(guides()).toEqual(["account-tour"]);
      await press("tour-next");
    }
    expect(guides()).toEqual(["install-hint"]);
    await press("install-hint-ok");
    expect(guides()).toEqual([]);
    act(() => root.unmount());
  });
});
