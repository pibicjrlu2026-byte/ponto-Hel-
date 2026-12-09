import { createSystemDialogTracker, SYSTEM_DIALOG_GRACE_MS } from "../systemDialog";

describe("caixas do sistema (issue #158)", () => {
  it("fica aberto enquanto o pedido de permissão não termina", async () => {
    let now = 1_000;
    const tracker = createSystemDialogTracker(() => now);
    expect(tracker.isOpen()).toBe(false);
    let answer!: (v: string) => void;
    const pending = tracker.run(() => new Promise<string>((r) => (answer = r)));
    expect(tracker.isOpen()).toBe(true);
    now += 60_000; // a pessoa demora a responder
    expect(tracker.isOpen()).toBe(true);
    answer("ok");
    await expect(pending).resolves.toBe("ok");
    expect(tracker.isOpen()).toBe(true); // ainda no instante de folga
    now += SYSTEM_DIALOG_GRACE_MS;
    expect(tracker.isOpen()).toBe(false);
  });

  it("fecha também quando o pedido falha", async () => {
    let now = 0;
    const tracker = createSystemDialogTracker(() => now);
    await expect(tracker.run(() => Promise.reject(new Error("negado")))).rejects.toThrow("negado");
    now += SYSTEM_DIALOG_GRACE_MS;
    expect(tracker.isOpen()).toBe(false);
  });

  it("conta pedidos ao mesmo tempo", async () => {
    let now = 0;
    const tracker = createSystemDialogTracker(() => now);
    let a!: () => void;
    let b!: () => void;
    const p1 = tracker.run(() => new Promise<void>((r) => (a = r)));
    const p2 = tracker.run(() => new Promise<void>((r) => (b = r)));
    a();
    await p1;
    now += SYSTEM_DIALOG_GRACE_MS * 2;
    expect(tracker.isOpen()).toBe(true); // o segundo ainda está aberto
    b();
    await p2;
    now += SYSTEM_DIALOG_GRACE_MS;
    expect(tracker.isOpen()).toBe(false);
  });
});
