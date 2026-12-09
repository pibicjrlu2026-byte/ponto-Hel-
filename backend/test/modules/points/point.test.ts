import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GetPublicPoint } from "../../../src/modules/points/getPublicPoint.js";
import { ListPublicPoints } from "../../../src/modules/points/listPublicPoints.js";
import { isValidPointId, nearest, toApprovedPoint, visibleOnMap } from "../../../src/modules/points/point.js";
import { DAY, fixedClock, NOW, point, seededDb } from "../../support/fakes.js";

describe("pontos públicos", () => {
  it("expõe os campos públicos de ponto aprovado, inclusive o telefone do ponto", () => {
    assert.deepEqual(toApprovedPoint("a", { name: "Padaria", status: "liberado", phone: "8299", lat: -9.5, lng: -35.7, hours: "7h" }), {
      id: "a", name: "Padaria", activity: null, address: null, hours: "7h", schedule: null, phone: "8299", lat: -9.5, lng: -35.7, training: null,
    });
    assert.equal(toApprovedPoint("b", { name: "X", status: "pending", lat: 0, lng: 0 }), null);
  });
  it("repassa o horário estruturado só no formato das regras (issue #179)", () => {
    const schedule = [{ days: [1, 2, 3, 4, 5], open: "08:00", close: "18:00" }, { days: [6], open: "08:00", close: "24:00" }];
    const base = { name: "Padaria", status: "liberado", lat: -9.5, lng: -35.7 };
    assert.deepEqual(toApprovedPoint("a", { ...base, schedule })?.schedule, schedule);
    assert.equal(toApprovedPoint("a", { ...base, schedule: [{ days: [7], open: "08:00", close: "18:00" }] })?.schedule, null);
    assert.equal(toApprovedPoint("a", { ...base, schedule: [{ days: [1], open: "8h", close: "18:00" }] })?.schedule, null);
    assert.equal(toApprovedPoint("a", { ...base, schedule: "seg a sex" })?.schedule, null);
  });
  it("ordena pela distância, aplica raio e limite", () => {
    const pts = visibleOnMap([point("longe", -9.7, -35.776), point("perto", -9.5561, -35.776), point("meio", -9.57, -35.776)], NOW);
    assert.deepEqual(nearest(pts, { lat: -9.556, lng: -35.776 }, 5, 10).map((x) => x.id), ["perto", "meio"]);
    assert.equal(nearest(pts, null, null, 2).length, 2);
  });
  it("lista pontos públicos por distância", async () => {
    const r = await new ListPublicPoints(seededDb(), fixedClock).execute({ from: { lat: -9.5618, lng: -35.7822 }, radiusKm: 5, limit: 10 });
    assert.deepEqual(r.map((p) => p.id), ["loja"]);
  });
  it("busca um ponto pelo ID e valida o formato do ID", async () => {
    const getPoint = new GetPublicPoint(seededDb(), fixedClock);
    assert.equal((await getPoint.execute("loja"))?.name, "Padaria");
    assert.equal(await getPoint.execute("nao-existe"), null);
    assert.ok(isValidPointId("loja_1"));
    assert.ok(!isValidPointId("../x"));
  });
});

describe("pontos no mapa conforme a formação", () => {
  const completedAt = NOW - DAY;
  const pts = [
    point("em-dia", -9.5, -35.7),
    point("sem-formacao", -9.5, -35.7, { training: null }),
    point("pendente", -9.5, -35.7, { training: { version: 1, completedAt, score: 85, dueAt: NOW + DAY } }),
    point("vencida", -9.5, -35.7, { training: { version: 1, completedAt, score: 85, dueAt: NOW } }),
  ];

  it("só mostra quem está em dia ou dentro do prazo, com o selo", () => {
    const onMap = visibleOnMap(pts, NOW);
    assert.deepEqual(onMap.map((p) => [p.id, p.training.status]), [["em-dia", "em_dia"], ["pendente", "atualizacao_pendente"]]);
    assert.deepEqual(onMap[0]?.training, { version: 1, completedAt: new Date(completedAt).toISOString(), status: "em_dia" });
    assert.ok(!("score" in onMap[0]!.training));
  });
  it("GetPublicPoint e a lista escondem ponto sem formação ou vencido", async () => {
    const db = seededDb();
    db.points = pts;
    const getPoint = new GetPublicPoint(db, fixedClock);
    assert.equal(await getPoint.execute("sem-formacao"), null);
    assert.equal(await getPoint.execute("vencida"), null);
    assert.equal((await getPoint.execute("pendente"))?.training.status, "atualizacao_pendente");
    const listed = await new ListPublicPoints(db, fixedClock).execute({ from: null, radiusKm: null, limit: 10 });
    assert.deepEqual(listed.map((p) => p.id), ["em-dia", "pendente"]);
  });
});
