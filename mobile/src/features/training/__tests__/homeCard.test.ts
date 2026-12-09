import { homeTrainingCard } from "../domain/statusText";
import type { TrainingStatus } from "../domain/types";

const done = { version: 1, completedAt: "2026-12-01T12:00:00.000Z", score: 100, dueAt: null };
const base: TrainingStatus = { state: "em_dia", visibleOnMap: true, dueAt: null, completed: done };

describe("cartão da formação no início do ponto", () => {
  it("ponto sem formação: convite no topo, com o botão de fazer", () => {
    const card = homeTrainingCard({ ...base, state: "nao_iniciada", visibleOnMap: false, completed: null });
    expect(card).toMatchObject({ first: true, action: "Fazer a formação" });
  });

  it("ponto em dia: cartão depois dos alertas, com Rever", () => {
    expect(homeTrainingCard(base)).toMatchObject({ first: false, tone: "ok", action: "Rever a formação" });
  });

  it("nova versão pendente também vai para o topo", () => {
    expect(homeTrainingCard({ ...base, state: "atualizacao_pendente", dueAt: "2026-12-20T12:00:00.000Z" }).first).toBe(true);
  });
});
