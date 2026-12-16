import { act } from "react";
import { createRoot } from "test-renderer";
import { googleMapsWebKey } from "@/shared/config/env";
import { MapCanvas } from "../components/MapCanvas.web";

jest.mock("@/shared/config/env", () => ({ googleMapsWebKey: jest.fn() }));
const mockGoogle = jest.fn();
jest.mock("../components/GoogleWebMap", () => ({
  GoogleWebMap: (props: { onFail: () => void }) => {
    mockGoogle(props);
    return null;
  },
}));

const props = { me: null, points: [], nearest: null, padding: { top: 0, right: 0, bottom: 0, left: 0 } };

async function mount(key: string) {
  jest.mocked(googleMapsWebKey).mockReturnValue(key);
  mockGoogle.mockClear();
  const root = createRoot({ textComponentTypes: ["Text"] });
  await act(async () => root.render(<MapCanvas {...props} />));
  const find = (testID: string) => root.container.queryAll((n) => n.props.testID === testID)[0];
  return { root, find };
}

describe("mapa do app web", () => {
  it("usa o Google Maps e, se ele falhar, avisa e deixa tentar de novo", async () => {
    const { root, find } = await mount("chave");
    expect(mockGoogle).toHaveBeenCalledTimes(1);
    expect(find("mapa-indisponivel")).toBeUndefined();
    await act(async () => mockGoogle.mock.calls[0][0].onFail());
    expect(find("mapa-indisponivel")).toBeDefined();
    await act(async () => find("mapa-indisponivel-retry")!.props.onClick({ nativeEvent: {} }));
    expect(mockGoogle).toHaveBeenCalledTimes(2);
    expect(find("mapa-indisponivel")).toBeUndefined();
    act(() => root.unmount());
  });

  it("sem a chave, avisa em vez de trocar de mapa", async () => {
    const { root, find } = await mount("");
    expect(find("mapa-indisponivel")).toBeDefined();
    expect(mockGoogle).not.toHaveBeenCalled();
    act(() => root.unmount());
  });
});
