import { act } from "react";
import { createRoot } from "test-renderer";
import { OpsCard } from "../components/OpsCard";
import type { OpsReport } from "../domain/ops";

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

    const review = root.container.queryAll((n) => n.props.testID === "ops-review-reviewed" && typeof n.props.onClick === "function")[0]!;
    await act(async () => review.props.onClick({ nativeEvent: {} }));
    expect(onReview).toHaveBeenCalledWith("event-1", "reviewed");
    await act(async () => root.unmount());
  });
});
