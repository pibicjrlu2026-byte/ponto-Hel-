import { filterOps, opsCategory, opsLabel, type OpsEvent } from "../domain/ops";

const ev = (over: Partial<OpsEvent>): OpsEvent => ({ at: "2026-12-12T10:00:00Z", level: "info", source: "api", route: "/api/alerts", method: "POST", status: 201, durationMs: 10, requestId: "r", message: null, ...over });

describe("registro de operações no painel", () => {
  it("nomes legíveis das ações", () => {
    expect(opsLabel(ev({}))).toBe("Alerta enviado");
    expect(opsLabel(ev({ route: "/api/alerts?action=cancel" }))).toBe("Alerta encerrado");
    expect(opsLabel(ev({ route: "/api/admin/training/publish?action=decide-point" }))).toBe("Decisão sobre ponto");
    expect(opsLabel(ev({ source: "app", route: "/estabelecimento" }))).toBe("Falha no app");
  });
  it("filtra falhas e concluídos", () => {
    const list = [ev({ level: "error", status: 503 }), ev({}), ev({ level: "warn" })];
    expect(filterOps(list, "erros")).toHaveLength(1);
    expect(filterOps(list, "concluidos")).toHaveLength(1);
    expect(filterOps(list, "tudo")).toHaveLength(3);
  });
  it("classifica eventos por metadados sem inspecionar payloads", () => {
    expect(opsCategory(ev({ status: 0, message: "Network request failed" }))).toBe("network");
    expect(opsCategory(ev({ status: 403 }))).toBe("security");
    expect(opsCategory(ev({ status: 503, message: "Tarefa agendada não configurada" }))).toBe("operational");
  });
});
