import { act } from "react";
import { createRoot } from "test-renderer";
import { createKeepUnlocked } from "../domain/idleLock";
import { useIdleLock } from "../hooks/useIdleLock";

jest.useFakeTimers();

const mounted: { unmount(): void }[] = [];
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));

async function mount(enabled: boolean, isHeld = () => false) {
  const onIdle = jest.fn();
  const touch: { current: () => void } = { current: () => undefined };
  function Harness({ on }: { on: boolean }) {
    touch.current = useIdleLock(on, onIdle, { idleMs: 1000, isHeld });
    return null;
  }
  const root = createRoot();
  mounted.push(root);
  await act(async () => root.render(<Harness on={enabled} />));
  return { onIdle, touch, rerender: (on: boolean) => act(async () => root.render(<Harness on={on} />)) };
}

describe("volta para a calculadora depois de um tempo sem uso (issue #140)", () => {
  it("tranca depois do tempo sem toques; cada toque recomeça a contagem", async () => {
    const { onIdle, touch } = await mount(true);
    act(() => jest.advanceTimersByTime(900));
    act(() => touch.current());
    act(() => jest.advanceTimersByTime(900));
    expect(onIdle).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(200));
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("desligado (estabelecimento ou calculadora na tela) não faz nada", async () => {
    const { onIdle, rerender } = await mount(false);
    act(() => jest.advanceTimersByTime(5000));
    expect(onIdle).not.toHaveBeenCalled();
    await rerender(true);
    act(() => jest.advanceTimersByTime(1000));
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("durante a rota ou um alerta, espera soltar", async () => {
    let held = true;
    const { onIdle } = await mount(true, () => held);
    act(() => jest.advanceTimersByTime(3000));
    expect(onIdle).not.toHaveBeenCalled();
    held = false;
    act(() => jest.advanceTimersByTime(1000));
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("pedidos para não trancar se somam e se soltam uma vez só", () => {
    const keep = createKeepUnlocked();
    const a = keep.hold();
    const b = keep.hold();
    a();
    a();
    expect(keep.isHeld()).toBe(true);
    b();
    expect(keep.isHeld()).toBe(false);
  });
});
