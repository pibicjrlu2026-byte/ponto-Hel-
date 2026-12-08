import {
  approachText,
  isTrackingActive,
  noticeFor,
  stageFor,
  staleText,
  walkingEtaSeconds,
  type ApproachStage,
} from "../domain/approach";

/** Percorre as distâncias e junta os avisos, como o hook faz a cada lote. */
function walk(distances: number[]) {
  let stage: ApproachStage | null = null;
  const notices: string[] = [];
  for (const d of distances) {
    const next = stageFor(d, stage);
    const notice = noticeFor(stage, next);
    if (notice) notices.push(notice);
    stage = next;
  }
  return { stage, notices };
}

describe("aproximação da vítima", () => {
  it("avisa ao entrar no raio de 150 m e ao chegar, uma vez cada", () => {
    expect(walk([800, 400, 140, 90, 60, 25, 20])).toEqual({ stage: "chegou", notices: ["perto", "chegou"] });
  });
  it("não repete o aviso quando o GPS oscila na borda do raio", () => {
    expect(walk([300, 149, 160, 148, 170]).notices).toEqual(["perto"]);
    expect(walk([300, 140, 200, 140]).notices).toEqual(["perto", "perto"]);
  });
  it("a primeira leitura não avisa, mesmo já perto", () => {
    expect(walk([100, 90]).notices).toEqual([]);
    expect(walk([20]).stage).toBe("chegou");
  });
  it("estima o tempo a pé e escreve sem o nome", () => {
    expect(Math.round(walkingEtaSeconds(130))).toBe(100);
    expect(approachText(420, "longe")).toBe("A 420 m, cerca de 5 min a pé.");
    expect(approachText(120, "perto")).toBe("Está chegando. A 120 m, cerca de 2 min a pé.");
    expect(approachText(10, "chegou")).toBe("Ela chegou ao ponto.");
    expect(approachText(2500, "longe")).toMatch(/^A 2,5 km/);
  });
  it("para ao encerrar o alerta ou depois de 30 min", () => {
    const createdAt = new Date(0);
    expect(isTrackingActive({ status: "open", createdAt }, 29 * 60_000)).toBe(true);
    expect(isTrackingActive({ status: "acknowledged", createdAt }, 31 * 60_000)).toBe(false);
    expect(isTrackingActive({ status: "closed", createdAt }, 1000)).toBe(false);
    expect(isTrackingActive({ status: "open", createdAt: null }, 1000)).toBe(true);
  });
  it("marca a posição antiga", () => {
    expect(staleText(null, 0)).toBeNull();
    expect(staleText(0, 60_000)).toBeNull();
    expect(staleText(0, 3 * 60_000)).toBe("Posição de 3 min atrás.");
  });
});
