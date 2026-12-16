import { actorText, fieldsText, reviewOptions, filterOps, latestFailure, opsCategory, opsLabel, unseenFailures, type OpsEvent } from "../domain/ops";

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

describe("aviso de falha já vista", () => {
  const now = Date.parse("2026-12-16T12:00:00.000Z");
  const at = (time: string, level = "error") => ev({ at: time, level: level as OpsEvent["level"] });
  const events = [at("2026-12-16T10:00:00.000Z"), at("2026-12-16T11:00:00.000Z"), at("2026-12-16T11:30:00.000Z", "info"), at("2026-12-10T11:00:00.000Z")];
  it("conta só falhas das últimas 24 h depois da última vista", () => {
    expect(unseenFailures(events, null, now)).toBe(2);
    expect(unseenFailures(events, "2026-12-16T10:00:00.000Z", now)).toBe(1);
    expect(latestFailure(events)).toBe("2026-12-16T11:00:00.000Z");
    expect(unseenFailures(events, latestFailure(events), now)).toBe(0);
    expect(unseenFailures([...events, at("2026-12-16T11:59:00.000Z")], latestFailure(events), now)).toBe(1);
  });
});

describe("auditoria do evento", () => {
  it("diz quem fez sem nunca nomear a usuária", () => {
    expect(actorText({ actorProfile: "company", actorName: "Padaria Sol" })).toBe("Padaria Sol · Ponto de acolhimento");
    expect(actorText({ actorProfile: "user", actorName: "Ana" })).toBe("Usuária (identidade protegida)");
    expect(actorText({ actorProfile: null })).toBe("Sem login (ou rotina do sistema)");
    expect(actorText({})).toBe("Não registrado neste evento");
  });

  it("lista os campos enviados em português, sem repetir", () => {
    expect(fieldsText({ fields: ["name", "hours", "schedule"] })).toBe("nome, horário");
    expect(fieldsText({ fields: [] })).toBe("Nenhum campo enviado");
    expect(fieldsText({})).toBe("Não registrado neste evento");
  });

  it("pendente só é opção enquanto é a situação atual", () => {
    expect(reviewOptions("open").map((o) => o.value)).toEqual(["open", "under_analysis", "reviewed", "ignored"]);
    expect(reviewOptions("reviewed").map((o) => o.value)).toEqual(["under_analysis", "reviewed", "ignored"]);
  });
});
