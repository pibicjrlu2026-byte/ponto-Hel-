import { homeTrainingCard } from "../domain/statusText";
import type { TrainingStatus } from "../domain/types";

const done = { version: 1, completedAt: "2026-12-01T12:00:00.000Z", score: 100, dueAt: null };
const base: TrainingStatus = { state: "em_dia", visibleOnMap: true, dueAt: null, completed: done };

describe("cartão da formação no início do ponto", () => {
  it("ponto sem formação: convite no topo, com o botão de fazer", () => {
    const card = homeTrainingCard({ ...base, state: "nao_iniciada", visibleOnMap: false, completed: null }, 1);
    expect(card).toMatchObject({ first: true, action: "Fazer a formação" });
  });

  it("ponto em dia: cartão depois dos alertas, com Rever", () => {
    expect(homeTrainingCard(base, 1)).toMatchObject({ first: false, tone: "ok", action: "Rever a formação" });
  });

  it("nova versão pendente também vai para o topo", () => {
    expect(homeTrainingCard({ ...base, state: "atualizacao_pendente", dueAt: "2026-12-20T12:00:00.000Z" }, 2).first).toBe(true);
  });

  it("equipe: vale a formação de cada pessoa", () => {
    const pending = homeTrainingCard({ ...base, role: "staff", mine: null }, 1);
    expect(pending).toMatchObject({ first: true, tone: "attention", action: "Fazer a minha formação", detail: "Você ainda não fez a sua formação." });
    const old = homeTrainingCard({ ...base, role: "staff", mine: { version: 1, completedAt: done.completedAt, score: 90 } }, 2);
    expect(old.first).toBe(true);
    const ok = homeTrainingCard({ ...base, role: "staff", mine: { version: 1, completedAt: done.completedAt, score: 90 } }, 1);
    expect(ok).toMatchObject({ first: false, action: "Rever a formação" });
  });
});
