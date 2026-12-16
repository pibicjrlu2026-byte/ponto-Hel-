import { act } from "react";
import { createRoot } from "test-renderer";
import { SuspiciousAlert, SuspiciousCard } from "../components/SuspiciousCard";
import { openCancellations, whereText, type SuspiciousCancellation } from "../domain/cancellations";

const item: SuspiciousCancellation = { id: "k1", pointName: "Padaria", alertAt: "2026-12-16T12:00:00Z", cancelledAt: "2026-12-16T12:05:00Z", place: { lat: -9.55, lng: -35.75 }, address: "Rua A, Maceió", review: "open" };

describe("atividades suspeitas", () => {
  it("endereço, coordenadas ou nada", () => {
    expect(whereText(item)).toBe("Rua A, Maceió");
    expect(whereText({ ...item, address: null })).toBe("-9.55000, -35.75000");
    expect(whereText({ address: null, place: null })).toBe("Local não registrado");
    expect(openCancellations([item, { ...item, review: "forwarded" }])).toBe(1);
  });
  it("registra o envio à polícia; o que já foi decidido não pede ação nem aviso", async () => {
    const onReview = jest.fn(async () => undefined);
    const root = createRoot({ textComponentTypes: ["Text"] });
    const done = { ...item, id: "k2", review: "forwarded" as const };
    await act(async () => root.render(<><SuspiciousAlert items={[done]} onOpen={jest.fn()} /><SuspiciousCard items={[done, item]} error={false} onReview={onReview} /></>));
    const byId = (id: string) => root.container.queryAll((n) => n.props.testID === id)[0];
    expect(byId("suspeitas-alerta")).toBeUndefined();
    expect(byId("suspeita-enviada-k2")).toBeUndefined();
    await act(async () => byId("suspeita-enviada-k1")!.props.onClick());
    expect(onReview).toHaveBeenCalledWith("k1", "forwarded");
    await act(async () => root.unmount());
  });
});
