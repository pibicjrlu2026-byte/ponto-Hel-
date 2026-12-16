import { act } from "react";
import { createRoot } from "test-renderer";
import { OpsCard } from "../components/OpsCard";
import type { OpsReport } from "../domain/ops";

jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const report: OpsReport = {
  errors24h: 1,
  completed24h: 0,
  events: [{
    id: "event-1",
    at: "2026-12-13T10:00:00.000Z",
    level: "error",
    source: "api",
    route: "/api/cron/retention",
    method: "POST",
    status: 503,
    durationMs: 42,
    requestId: "trace-1",
    message: "Tarefa agendada não configurada",
    actorProfile: "admin",
    actorName: "Ana",
    reviewStatus: "open",
    reviewedBy: null,
    reviewedAt: null,
  }],
};

describe("detalhes e revisão do registro de operações", () => {
  it("abre os detalhes do evento e permite registrar a revisão", async () => {
    const onReview = jest.fn(async () => undefined);
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<OpsCard report={report} error={false} onReload={() => undefined} onReview={onReview} />));
    expect(root.container.queryAll((n) => n.props.testID === "ops-event-details")).toHaveLength(0);

    const row = root.container.queryAll((n) => n.props.testID === "ops-event-0" && typeof n.props.onClick === "function")[0]!;
    await act(async () => row.props.onClick({ nativeEvent: {} }));
    expect(root.container.queryAll((n) => n.props.testID === "ops-event-details")).toHaveLength(1);
    expect(root.container.queryAll((n) => n.props.testID === "ops-category")[0]!.children.join("")).toContain("Erro operacional");

    expect(root.container.queryAll((n) => n.props.testID === "ops-actor")[0]!.children.join("")).toBe("Ana · Administração");
    const field = root.container.queryAll((n) => n.props.testID === "ops-review" && typeof n.props.onClick === "function")[0]!;
    await act(async () => field.props.onClick({ nativeEvent: {} }));
    const review = root.container.queryAll((n) => n.props.testID === "ops-review-reviewed" && typeof n.props.onClick === "function")[0]!;
    await act(async () => review.props.onClick({ nativeEvent: {} }));
    expect(onReview).toHaveBeenCalledWith("event-1", "reviewed");
    await act(async () => root.unmount());
  });

  it("eventos concluídos continuam expansíveis, mas não oferecem classificação", async () => {
    const successReport: OpsReport = {
      ...report,
      errors24h: 0,
      events: [{ ...report.events[0]!, level: "info", status: 201, message: null }],
    };
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<OpsCard report={successReport} error={false} onReload={() => undefined} onReview={jest.fn(async () => undefined)} />));
    const completed = root.container.queryAll((n) => n.props.testID === "chip-concluidos" && typeof n.props.onClick === "function")[0]!;
    await act(async () => completed.props.onClick({ nativeEvent: {} }));
    const row = root.container.queryAll((n) => n.props.testID === "ops-event-0" && typeof n.props.onClick === "function")[0]!;
    await act(async () => row.props.onClick({ nativeEvent: {} }));
    expect(root.container.queryAll((n) => n.props.testID === "ops-event-details")).toHaveLength(1);
    expect(root.container.queryAll((n) => typeof n.props.testID === "string" && n.props.testID.startsWith("ops-review"))).toHaveLength(0);
    await act(async () => root.unmount());
  });

  it("eventos de alerta ainda permitem classificação", async () => {
    const alertReport: OpsReport = {
      ...report,
      events: [{ ...report.events[0]!, level: "warn" }],
    };
    const root = createRoot({ textComponentTypes: ["Text"] });
    await act(async () => root.render(<OpsCard report={alertReport} error={false} onReload={() => undefined} onReview={jest.fn(async () => undefined)} />));
    const allEvents = root.container.queryAll((n) => n.props.testID === "chip-tudo" && typeof n.props.onClick === "function")[0]!;
    await act(async () => allEvents.props.onClick({ nativeEvent: {} }));
    const row = root.container.queryAll((n) => n.props.testID === "ops-event-0" && typeof n.props.onClick === "function")[0]!;
    await act(async () => row.props.onClick({ nativeEvent: {} }));
    expect(root.container.queryAll((n) => n.props.testID === "ops-review" && typeof n.props.onClick === "function")).toHaveLength(1);
    await act(async () => root.unmount());
  });
});
