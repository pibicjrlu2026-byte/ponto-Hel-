import { visibleSafePoint, type PointDoc } from "@/features/points/domain/types";
import { formatDayMonth, personalText, publicBadgeText, statusCardText } from "../domain/statusText";
import { badgeFor, isVisibleOnMap, parsePointTraining } from "../domain/visibility";

const NOW = Date.parse("2026-12-08T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const done = { version: 1, completedAt: NOW - 10 * DAY, score: 90, dueAt: null };

describe("regra de visibilidade no mapa", () => {
  it("só mostra ponto com formação concluída e prazo não vencido", () => {
    expect(isVisibleOnMap(null, NOW)).toBe(false);
    expect(isVisibleOnMap(done, NOW)).toBe(true);
    expect(isVisibleOnMap({ ...done, dueAt: NOW + DAY }, NOW)).toBe(true);
    expect(isVisibleOnMap({ ...done, dueAt: NOW }, NOW)).toBe(false);
    expect(isVisibleOnMap({ ...done, dueAt: NOW - DAY }, NOW)).toBe(false);
  });

  it("lê Timestamp do Firestore, texto ISO ou número e recusa formato errado", () => {
    const ts = (ms: number) => ({ toMillis: () => ms });
    expect(parsePointTraining({ version: 1, completedAt: ts(5), score: 80, dueAt: ts(9) })).toEqual({ version: 1, completedAt: 5, score: 80, dueAt: 9 });
    expect(parsePointTraining({ version: 1, completedAt: "2026-12-01T00:00:00.000Z" })).toMatchObject({ score: 0, dueAt: null });
    expect(parsePointTraining({ version: "1", completedAt: 5 })).toBeNull();
    expect(parsePointTraining({ version: 1, completedAt: "ontem" })).toBeNull();
    expect(parsePointTraining(null)).toBeNull();
  });

  it("gera o selo em dia ou em atualização", () => {
    expect(badgeFor(done, NOW)).toEqual({ version: 1, completedAt: new Date(done.completedAt).toISOString(), status: "em_dia" });
    expect(badgeFor({ ...done, dueAt: NOW + DAY }, NOW)?.status).toBe("atualizacao_pendente");
    expect(badgeFor({ ...done, dueAt: NOW - DAY }, NOW)).toBeNull();
  });

  it("o reserva do Firestore esconde pontos sem formação válida", () => {
    const doc: PointDoc = { name: "Padaria", lat: -9.5, lng: -35.7, status: "liberado", createdAt: new Date(0) };
    expect(visibleSafePoint("a", doc, NOW)).toBeNull();
    expect(visibleSafePoint("a", { ...doc, training: { version: 1, completedAt: { toMillis: () => NOW - DAY }, dueAt: { toMillis: () => NOW - 1 } } }, NOW)).toBeNull();
    expect(visibleSafePoint("a", { ...doc, training: { version: 1, completedAt: { toMillis: () => NOW - DAY }, dueAt: null } }, NOW)).toMatchObject({
      id: "a",
      latitude: -9.5,
      training: { status: "em_dia" },
    });
  });
});

describe("textos da formação", () => {
  it("formata a data no horário de Maceió", () => {
    expect(formatDayMonth("2026-12-31T02:00:00.000Z")).toBe("30/12");
    expect(formatDayMonth("2027-01-05T15:00:00.000Z")).toBe("05/01");
  });

  it("descreve cada situação do ponto", () => {
    const base = { visibleOnMap: false, dueAt: null, completed: null };
    expect(statusCardText({ ...base, state: "nao_iniciada" }).title).toBe("Faça a formação para aparecer no mapa");
    expect(
      statusCardText({ ...base, state: "em_dia", visibleOnMap: true, completed: { version: 1, completedAt: "2026-12-03T15:00:00.000Z", score: 90, dueAt: null } }),
    ).toMatchObject({ tone: "ok", title: "Formação em dia · v1 · 03/12" });
    expect(statusCardText({ ...base, state: "atualizacao_pendente", dueAt: "2027-01-07T15:00:00.000Z" }).title).toBe(
      "Nova versão do protocolo: conclua até 07/01",
    );
    expect(statusCardText({ ...base, state: "vencida" }).title).toBe("Prazo vencido: conclua para voltar ao mapa");
  });

  it("selo público", () => {
    expect(publicBadgeText({ version: 1, completedAt: "", status: "em_dia" })).toBe("Ponto com formação em dia");
    expect(publicBadgeText({ version: 1, completedAt: "", status: "atualizacao_pendente" })).toBe("Formação em atualização");
  });
});

describe("formação por pessoa (issue #111)", () => {
  const base = { state: "em_dia" as const, visibleOnMap: true, dueAt: null, completed: null };
  it("diz se a pessoa já fez a própria formação", () => {
    expect(personalText({ ...base, mine: null, role: "staff" }, 1)).toBe("Você ainda não fez a sua formação.");
    expect(personalText({ ...base, mine: { version: 1, completedAt: "2026-12-03T15:00:00.000Z", score: 90 } }, 2)).toBe("Sua formação é da v1: faça a versão nova.");
    expect(personalText({ ...base, mine: { version: 2, completedAt: "2026-12-03T15:00:00.000Z", score: 90 } }, 2)).toBe("Sua formação: em dia · v2 · 03/12");
  });
  it("com a API anterior (sem mine), não mostra nada", () => {
    expect(personalText(base, 1)).toBeNull();
  });
});
