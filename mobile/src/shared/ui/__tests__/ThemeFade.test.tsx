import { act } from "react";
import { Platform } from "react-native";
import { createRoot } from "test-renderer";
import { palettes } from "../theme";
import { ThemeFade } from "../ThemeFade";

let mockScheme = "light";
jest.mock("../theme", () => {
  const real = jest.requireActual<typeof import("../theme")>("../theme");
  return { ...real, usePalette: () => real.palettes[mockScheme as "light" | "dark"] };
});

it("na troca de tema, o fundo anterior cobre a tela e some em 250 ms", async () => {
  jest.useFakeTimers();
  expect(Platform.OS).not.toBe("web");
  const root = createRoot({ textComponentTypes: ["Text"] });
  const veil = () => root.container.queryAll((n) => n.props.testID === "troca-de-tema")[0];
  await act(async () => root.render(<ThemeFade />));
  expect(veil()).toBeUndefined();
  mockScheme = "dark";
  await act(async () => root.render(<ThemeFade />));
  expect(JSON.stringify(veil()?.props.style)).toContain(palettes.light.background);
  await act(async () => { jest.advanceTimersByTime(400); });
  expect(veil()).toBeUndefined();
  await act(async () => root.unmount());
  jest.useRealTimers();
});
