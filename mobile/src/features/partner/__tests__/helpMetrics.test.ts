import type { IncomingAlert } from "@/features/alerts/domain/types";
import { helpMetrics, shouldOpenTraining, waitingAlerts } from "../domain/helpMetrics";

const NOW = new Date(2026, 11, 11, 12).getTime();
const day = (n: number) => new Date(NOW - n * 24 * 60 * 60 * 1000);
const alert = (over: Partial<IncomingAlert>): IncomingAlert => ({
  id: Math.random().toString(36),
  fromName: null,
  toType: "company",
  toUid: "ponto",
  lat: null,
  lng: null,
  status: "open",
  outcome: null,
  outcomeType: null,
  closedBySender: false,
  createdAt: day(1),
  ...over,
});

describe("métricas de auxílio do ponto", () => {
  const alerts = [
    alert({ status: "open", createdAt: day(0.1) }),
    alert({ status: "acknowledged", createdAt: day(0.1) }),
    alert({ status: "closed", outcomeType: "acolhida", createdAt: day(10) }),
    alert({ status: "closed", outcomeType: "policia", createdAt: day(40) }),
    alert({ status: "closed", outcomeType: "sem_contato" }),
    alert({ status: "closed", closedBySender: true }),
    alert({ toType: "contact", status: "open" }),
  ];

  it("conta o que espera ação, os atendidos e os dos últimos 30 dias", () => {
    expect(helpMetrics(alerts, NOW)).toEqual({ waiting: 2, helped: 2, recent: 5, total: 6 });
  });
  it("só os do ponto que ainda não foram encerrados aparecem no início", () => {
    expect(waitingAlerts(alerts, NOW).map((a) => a.status)).toEqual(["open", "acknowledged"]);
  });
  it("pedido com mais de um dia não fica esperando para sempre", () => {
    const old = [alert({ createdAt: day(2) }), alert({ createdAt: day(2), status: "acknowledged" }), alert({ createdAt: day(0.5) })];
    expect(waitingAlerts(old, NOW)).toEqual([old[2]]);
    expect(helpMetrics(old, NOW).waiting).toBe(1);
  });
  it("sem alertas, tudo zero", () => {
    expect(helpMetrics([], NOW)).toEqual({ waiting: 0, helped: 0, recent: 0, total: 0 });
  });
});

describe("primeiro acesso leva à formação", () => {
  it("só quando a formação não foi iniciada e ainda não abriu nesta sessão", () => {
    expect(shouldOpenTraining("nao_iniciada", false)).toBe(true);
    expect(shouldOpenTraining("nao_iniciada", true)).toBe(false);
    expect(shouldOpenTraining("em_dia", false)).toBe(false);
    expect(shouldOpenTraining(undefined, false)).toBe(false);
  });
});
