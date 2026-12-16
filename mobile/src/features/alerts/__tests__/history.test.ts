import { ratingProblem, RATING_COMMENT_MAX, requestOutcome, requestRecipients, withRating, type SentRequest } from "../domain/history";

const req = (over: Partial<SentRequest> = {}): SentRequest => ({
  key: "k1",
  createdAtMs: 1,
  state: "closed",
  cancelledBySender: false,
  contacts: 2,
  point: { alertId: "k1_loja", pointId: "loja", pointName: "Padaria", status: "closed", outcomeType: "acolhida", rating: null, canRate: true },
  ...over,
});

describe("histórico de alertas enviados (issue #185)", () => {
  it("diz para quem foi sem nomear os contatos", () => {
    expect(requestRecipients(req())).toBe("Padaria e 2 contatos");
    expect(requestRecipients(req({ contacts: 1, point: null }))).toBe("1 contato");
    expect(requestRecipients(req({ contacts: 0, point: { ...req().point!, pointName: null } }))).toBe("Ponto de acolhimento");
  });

  it("como terminou: cancelado por ela, desfecho do ponto ou sem desfecho", () => {
    expect(requestOutcome(req({ cancelledBySender: true }))).toBe("Você cancelou o alerta.");
    expect(requestOutcome(req())).toBe("Acolhida no local");
    expect(requestOutcome(req({ state: "expired", point: { ...req().point!, outcomeType: null } }))).toBe("Sem desfecho registrado.");
    expect(requestOutcome(req({ state: "open", point: null }))).toBeNull();
  });

  it("nota de 1 a 5 obrigatória e comentário com limite", () => {
    expect(ratingProblem(null, "")).toMatch(/nota/);
    expect(ratingProblem(6, "")).toMatch(/nota/);
    expect(ratingProblem(4, "")).toBeNull();
    expect(ratingProblem(4, "x".repeat(RATING_COMMENT_MAX + 1))).toMatch(/500/);
  });

  it("depois de avaliar, a nota aparece e não dá para avaliar de novo", () => {
    const [r] = withRating([req()], "k1_loja", { rating: 5, comment: null });
    expect(r!.point).toMatchObject({ rating: { rating: 5, comment: null }, canRate: false });
  });
});
