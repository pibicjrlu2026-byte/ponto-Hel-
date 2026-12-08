import { ACCREDITATION_CRITERIA, criterionLabel } from "../domain/criteria";
import { decisionProblem, describeDecision, toggleCriterion } from "../domain/decision";

const ALL = ACCREDITATION_CRITERIA.map((c) => c.id);

describe("critérios de credenciamento (issue #112)", () => {
  it("aprovar exige todos os critérios", () => {
    expect(decisionProblem("liberado", ALL, "")).toBeNull();
    expect(decisionProblem("liberado", ALL.slice(1), "")).toBe("Para aprovar, marque todos os critérios.");
  });
  it("bloquear exige o motivo, com limite de tamanho", () => {
    expect(decisionProblem("bloqueado", [], "  ")).toMatch(/escreva o motivo/);
    expect(decisionProblem("bloqueado", ["visita"], "Sem local reservado.")).toBeNull();
    expect(decisionProblem("bloqueado", [], "x".repeat(501))).toMatch(/até 500/);
  });
  it("marca e desmarca critérios e mostra o nome de cada um", () => {
    expect(toggleCriterion(toggleCriterion([], "visita"), "horario")).toEqual(["visita", "horario"]);
    expect(toggleCriterion(["visita"], "visita")).toEqual([]);
    expect(criterionLabel("visita")).toBe("Visita da equipe feita");
    expect(criterionLabel("antigo")).toBe("antigo");
  });
  it("descreve quem decidiu e quando, no horário de Maceió", () => {
    const at = new Date(Date.UTC(2026, 11, 8, 12, 30));
    expect(describeDecision({ status: "liberado", previousStatus: "pending", criteria: ALL, reason: null, adminName: "Carla", at })).toBe(
      "Liberado por Carla em 08/12/2026, 09:30",
    );
    expect(describeDecision({ status: "bloqueado", previousStatus: "pending", criteria: [], reason: "x", adminName: null, at: null })).toBe("Bloqueado");
  });
});
