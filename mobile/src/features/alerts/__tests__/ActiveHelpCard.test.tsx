import { act } from "react";
import { createRoot } from "test-renderer";
import { ActiveHelpCard } from "../components/ActiveHelpCard";
import { activeHelpStatus } from "../domain/helpMessages";
import { activeHelpStore } from "../domain/activeHelp";

jest.mock("@/shared/firebase/client", () => ({ getFirebase: jest.fn() }));
jest.mock("@/shared/crypto", () => ({ randomUUID: () => "k", sha256Hex: jest.fn() }));
jest.mock("@/features/auth/hooks/AuthProvider", () => ({ useAuth: () => ({ user: { uid: "ela" }, profile: { role: "user" } }) }));
jest.mock("../useCases/helpService", () => ({ cancelHelp: jest.fn() }));
jest.mock("../hooks/useHelpStatus", () => ({ useHelpStatus: jest.fn() }));
jest.mock("@/features/safetyCode/hooks/useSafetyCode", () => ({ useSafetyCode: () => ({ status: "ready", view: { code: "4525", previousCode: null, secondsLeft: 540, expired: false } }) }));

it("diz se o ponto já viu, com o nome dele", () => {
  expect(activeHelpStatus({ pointId: "a", pointName: "Padaria" }, true)).toEqual({ title: "Alerta enviado", detail: "Padaria ainda não confirmou · trajeto compartilhado" });
  expect(activeHelpStatus({ pointId: "a", pointName: "Padaria", acknowledged: true }, false)).toEqual({ title: "O ponto confirmou", detail: "Padaria espera você" });
  expect(activeHelpStatus({ pointId: null }, false).detail).toBe("Seus contatos foram avisados");
});

it("mostra o código inteiro e o olho esconde só os números", async () => {
  activeHelpStore.set({ key: "k", pointId: "a", pointName: "Padaria", startedAt: Date.now() });
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<ActiveHelpCard />));
  const shown = () => JSON.stringify(root.container.toJSON());
  expect(shown()).toContain("45 25");
  const eye = root.container.queryAll((n) => n.props.testID === "esconder-codigo")[0]!;
  await act(async () => (eye.props.onPress ?? eye.props.onClick)());
  expect(shown()).not.toContain("45 25");
  expect(shown()).toContain("Padaria ainda não confirmou");
  await act(async () => { root.unmount(); activeHelpStore.set(null); });
});
