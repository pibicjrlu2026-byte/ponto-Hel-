import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { EXPORT_COLUMNS, type ExportDataset } from "../../../src/modules/insights/exportRows.js";
import { verifyExportToken } from "../../../src/modules/insights/exportLink.js";
import { FirestoreInsightsSource, FirestoreUsageCounter, requestKeyOf } from "../../../src/modules/insights/infra/firestoreInsightsSource.js";
import { InsightsRejectedError } from "../../../src/modules/insights/insightsError.js";
import type { Indicator } from "../../../src/modules/insights/metrics.js";
import { ExportTerritorialBase, GetMetrics, parseUsage, RecordUsage } from "../../../src/modules/insights/useCases.js";
import { FakeFirestore } from "../../support/fakeFirestore.js";
import { fixedClock, NOW } from "../../support/fakes.js";
import { insightsDb, PERSONAL } from "../../support/insightsFixture.js";
import { twoTerritories } from "../../support/territories.js";

const admins = { isAdmin: async (uid: string) => uid === "admin" };
const territories = twoTerritories();
let db: FakeFirestore;
beforeEach(() => {
  db = insightsDb();
});

const exporter = () => new ExportTerritorialBase(admins, new FirestoreInsightsSource(db.asFirestore()), territories, fixedClock);
const metrics = () => new GetMetrics(admins, new FirestoreInsightsSource(db.asFirestore()), territories, fixedClock);
const notAdmin = (e: unknown) => e instanceof InsightsRejectedError && e.reason === "not_admin";
const invalidFilter = (e: unknown) => e instanceof InsightsRejectedError && e.reason === "invalid_filter";
const req = (dataset: ExportDataset, format: "csv" | "geojson" = "csv", over: Partial<{ territorio: string | null; de: string | null; ate: string | null }> = {}) => ({ dataset, format, territorio: null, de: null, ate: null, ...over });

const csvLines = (body: string) => body.replace(/^﻿/, "").trimEnd().split("\r\n");
const byId = (list: Indicator[], id: string) => list.find((i) => i.id === id)!;

describe("exportação da base territorial (issue #115)", () => {
  it("só a equipe exporta", async () => {
    await assert.rejects(exporter().execute("ana", req("pontos")), notAdmin);
    await assert.rejects(exporter().link("ana", req("pontos"), "segredo"), notAdmin);
  });

  for (const dataset of ["pontos", "comercios", "alertas"] as const) {
    for (const format of ["csv", "geojson"] as const) {
      it(`${dataset} em ${format} não leva nenhum dado pessoal`, async () => {
        const file = await exporter().execute("admin", req(dataset, format));
        for (const personal of PERSONAL) assert.ok(!file.body.includes(personal), `${personal} vazou em ${dataset}.${format}`);
        for (const field of ["name", "nome", "cpf", "phone", "telefone", "address", "endereco", "uid", "createdBy", "notes", "outcome\"", "fromName", "comment"]) {
          assert.ok(!file.body.includes(field), `campo ${field} em ${dataset}.${format}`);
        }
        assert.match(file.filename, new RegExp(`^ponto-helo-${dataset}-todos-2026-12-08\\.${format}$`));
      });
    }
  }

  it("pontos: colunas fechadas, coordenada arredondada, credenciamento e formação", async () => {
    const file = await exporter().execute("admin", req("pontos"));
    assert.equal(file.contentType, "text/csv; charset=utf-8");
    assert.ok(file.body.startsWith("﻿"));
    const [header, ...rows] = csvLines(file.body);
    assert.equal(header, EXPORT_COLUMNS.pontos.join(","));
    assert.deepEqual(rows.sort(), [
      "arapiraca-teste,pending,Farmácia,-9.75,-36.66,2026-12-05,,nao_iniciada,",
      "maceio-parte-alta,liberado,Padaria,-9.56012,-35.78012,2026-11-18,2026-11-23,em_dia,1",
    ]);
  });

  it("comércios: sem nome, endereço nem observação; texto que vira fórmula é neutralizado", async () => {
    const [header, ...rows] = csvLines((await exporter().execute("admin", req("comercios"))).body);
    assert.equal(header, EXPORT_COLUMNS.comercios.join(","));
    assert.ok(rows.includes(`maceio-parte-alta,validated,mercadinho,"'=HYPERLINK(""x"")",comercial,2a5,sim,5,-9.561,-35.781,2026-11-13,sim,sim`), rows.join("\n"));
    assert.ok(rows.includes("arapiraca-teste,pending,farmacia,,24h,1,nao,3,-9.751,-36.661,2026-12-04,nao,nao"), rows.join("\n"));
  });

  it("alertas: só contagens por território, mês e célula de ~1 km; célula com poucos pedidos perde a localização", async () => {
    const [header, ...rows] = csvLines((await exporter().execute("admin", req("alertas"))).body);
    assert.equal(header, "territorio,mes,celula_lat,celula_lng,pedidos");
    assert.deepEqual(rows, [
      "arapiraca-teste,2026-12,,,1",
      "maceio-parte-alta,2025-01,,,1",
      // O pedido para ponto e contato conta uma vez: três pedidos na mesma célula.
      "maceio-parte-alta,2026-12,-9.565,-35.785,3",
    ]);
  });

  it("GeoJSON abre no QGIS: pontos como Point e células de alerta como Polygon", async () => {
    const points = JSON.parse((await exporter().execute("admin", req("pontos", "geojson"))).body);
    assert.equal(points.type, "FeatureCollection");
    assert.equal(points.features.length, 2);
    assert.deepEqual(points.features.find((f: { properties: { situacao: string } }) => f.properties.situacao === "liberado").geometry, { type: "Point", coordinates: [-35.78012, -9.56012] });
    const cells = JSON.parse((await exporter().execute("admin", req("alertas", "geojson"))).body);
    assert.equal(cells.features.length, 1);
    assert.equal(cells.features[0].geometry.type, "Polygon");
    assert.deepEqual(cells.features[0].geometry.coordinates[0][0], [-35.79, -9.57]);
    assert.equal(cells.features[0].properties.pedidos, 3);
  });

  it("filtra por território e período", async () => {
    const [, ...rows] = csvLines((await exporter().execute("admin", req("pontos", "csv", { territorio: "arapiraca-teste" }))).body);
    assert.equal(rows.length, 1);
    assert.ok(rows[0]!.startsWith("arapiraca-teste,"));
    const [, ...recent] = csvLines((await exporter().execute("admin", req("comercios", "csv", { de: "2026-12-01", ate: "2026-12-08" }))).body);
    assert.equal(recent.length, 1);
    const file = await exporter().execute("admin", req("alertas", "csv", { territorio: "arapiraca-teste" }));
    assert.match(file.filename, /-arapiraca-teste-/);
    await assert.rejects(exporter().execute("admin", req("pontos", "csv", { territorio: "nao-existe" })), invalidFilter);
    await assert.rejects(exporter().execute("admin", req("pontos", "csv", { de: "2026-12-08", ate: "2026-12-01" })), invalidFilter);
  });

  it("gera link de 10 minutos assinado, sem dado pessoal além do uid de quem pediu", async () => {
    const { path, expiresAt } = await exporter().link("admin", req("alertas", "geojson"), "segredo");
    assert.equal(expiresAt, NOW + 10 * 60_000);
    const token = new URL(`http://x${path}`).searchParams.get("token")!;
    assert.ok(path.startsWith("/api/admin/export?token="));
    assert.deepEqual(verifyExportToken(token, "segredo", NOW), { ...req("alertas", "geojson"), uid: "admin", exp: NOW + 10 * 60_000 });
  });
});

describe("indicadores do MVP (issue #116)", () => {
  it("só a equipe vê", async () => {
    await assert.rejects(metrics().execute("ana", {}), notAdmin);
    await assert.rejects(metrics().execute("admin", { territorio: "nao-existe" }), invalidFilter);
  });

  it("todo indicador tem fórmula e fonte", async () => {
    const report = await metrics().execute("admin", {});
    assert.ok(report.indicators.length >= 15);
    for (const i of report.indicators) {
      assert.ok(i.formula.length > 10 && i.source.length > 5, i.id);
    }
    assert.deepEqual(report.territories.map((t) => t.id), ["maceio-parte-alta", "arapiraca-teste"]);
    assert.deepEqual(report.period, { de: null, ate: null, timeZone: "America/Maceio" });
  });

  it("calcula os números de todo o histórico", async () => {
    const { indicators: list } = await metrics().execute("admin", {});
    assert.deepEqual(byId(list, "pontos_por_situacao").breakdown, { pending: 1, liberado: 1, bloqueado: 0 });
    assert.equal(byId(list, "pontos_no_mapa").value, 1);
    assert.equal(byId(list, "credenciamentos_periodo").value, 1);
    assert.equal(byId(list, "comercios_mapeados").value, 2);
    assert.equal(byId(list, "taxa_adesao").value, 50);
    assert.deepEqual(byId(list, "formacoes").breakdown, { aprovadas: 1, reprovadas: 1 });
    assert.equal(byId(list, "taxa_aprovacao_formacao").value, 50);
    assert.equal(byId(list, "pedidos_de_ajuda").value, 5);
    assert.deepEqual(byId(list, "pedidos_de_ajuda").breakdown, { com_ponto: 4, so_contatos: 1 });
    assert.equal(byId(list, "alertas_por_desfecho").value, 6);
    assert.equal(byId(list, "alertas_por_desfecho").breakdown!.acolhida, 1);
    assert.equal(byId(list, "alertas_por_desfecho").breakdown!.policia, 1);
    assert.equal(byId(list, "alertas_por_desfecho").breakdown!.em_aberto, 4);
    assert.equal(byId(list, "tempo_ate_atendimento").value, 7);
    assert.equal(byId(list, "tempo_ate_encerrar").value, 40);
    assert.equal(byId(list, "nota_media_pontos").value, 4);
    assert.equal(byId(list, "aberturas_mapa").value, 10);
    assert.equal(byId(list, "rotas_iniciadas").value, 2);
    assert.equal(byId(list, "respostas_usabilidade").value, 3);
    assert.equal(byId(list, "nota_sus").value, 83.3);
    assert.deepEqual(byId(list, "nota_sus").breakdown, { usuaria: 100, estabelecimento: 50, estudante: 100 });
  });

  it("separa por território (o segundo território aparece sozinho)", async () => {
    const { indicators: list, territory } = await metrics().execute("admin", { territorio: "arapiraca-teste" });
    assert.equal(territory, "arapiraca-teste");
    assert.deepEqual(byId(list, "pontos_por_situacao").breakdown, { pending: 1, liberado: 0, bloqueado: 0 });
    assert.equal(byId(list, "pedidos_de_ajuda").value, 1);
    assert.equal(byId(list, "nota_media_pontos").value, 3);
    assert.equal(byId(list, "aberturas_mapa").value, 3);
    assert.equal(byId(list, "respostas_usabilidade").value, 1);
    assert.equal(byId(list, "taxa_adesao").value, 0);
    assert.equal(byId(list, "formacoes").value, 0);
    assert.equal(byId(list, "taxa_aprovacao_formacao").value, null);
  });

  it("recorta pelo período (dias no fuso do território)", async () => {
    const { indicators: list, period } = await metrics().execute("admin", { de: "2026-12-05", ate: "2026-12-08" });
    assert.deepEqual(period, { de: "2026-12-05", ate: "2026-12-08", timeZone: "America/Maceio" });
    assert.equal(byId(list, "pedidos_de_ajuda").value, 2);
    assert.equal(byId(list, "pontos_cadastrados_periodo").value, 1);
    assert.equal(byId(list, "credenciamentos_periodo").value, 0);
    assert.equal(byId(list, "aberturas_mapa").value, 10);
    const old = await metrics().execute("admin", { de: "2025-01-01", ate: "2025-01-31" });
    assert.equal(byId(old.indicators, "pedidos_de_ajuda").value, 1);
    assert.equal(byId(old.indicators, "tempo_ate_encerrar").value, 50);
  });
});

describe("evolução no tempo", () => {
  const line = (s: { lines: { id: string; values: number[] }[] }, id: string) => s.lines.find((l) => l.id === id)!.values;
  const total = (values: number[]) => values.reduce((a, b) => a + b, 0);

  it("período curto sai por dia e soma o mesmo que o indicador", async () => {
    const { series, indicators } = await metrics().execute("admin", { de: "2026-12-05", ate: "2026-12-08" });
    assert.equal(series.unit, "day");
    assert.deepEqual(series.buckets, ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"]);
    assert.equal(total(line(series, "pedidos")), byId(indicators, "pedidos_de_ajuda").value);
    assert.deepEqual(line(series, "mapa"), [0, 0, 10, 0]);
    assert.equal(total(line(series, "cadastros")), 1);
  });
  it("todo o histórico sai por mês, com os pedidos anonimizados no mês certo", async () => {
    const { series, indicators } = await metrics().execute("admin", {});
    assert.equal(series.unit, "month");
    assert.equal(series.buckets[0], "2025-01");
    assert.equal(line(series, "pedidos")[0], 1);
    assert.equal(total(line(series, "pedidos")), byId(indicators, "pedidos_de_ajuda").value);
    assert.equal(total(line(series, "formacoes")), 1);
  });
  it("três meses saem por semana e respeitam o território", async () => {
    const { series } = await metrics().execute("admin", { de: "2026-10-01", ate: "2026-12-29", territorio: "arapiraca-teste" });
    assert.equal(series.unit, "week");
    assert.equal(series.buckets.length, 13);
    assert.equal(total(line(series, "mapa")), 3);
    assert.equal(total(line(series, "rotas")), 0);
  });
});

describe("contagem anônima de uso", () => {
  it("lê o evento e cai no território padrão se o informado não existe", () => {
    assert.deepEqual(parseUsage({ evento: "mapa_aberto", territorio: "arapiraca-teste" }, territories), { event: "mapOpens", territory: "arapiraca-teste" });
    assert.deepEqual(parseUsage({ evento: "rota_iniciada", territorio: "xyz" }, territories), { event: "routesStarted", territory: "maceio-parte-alta" });
    assert.equal(parseUsage({ evento: "outro" }, territories), null);
    assert.equal(parseUsage(null, territories), null);
  });
  it("soma no contador do dia local, sem nada que identifique", async () => {
    const empty = new FakeFirestore(() => NOW);
    const record = new RecordUsage(new FirestoreUsageCounter(empty.asFirestore()), territories, fixedClock);
    await record.execute({ event: "mapOpens", territory: "maceio-parte-alta" });
    await record.execute({ event: "mapOpens", territory: "maceio-parte-alta" });
    await record.execute({ event: "routesStarted", territory: "maceio-parte-alta" });
    assert.deepEqual(empty.store.get("usageDaily/2026-12-08_maceio-parte-alta"), { day: "2026-12-08", territory: "maceio-parte-alta", mapOpens: 2, routesStarted: 1 });
  });
  it("a chave do pedido sai do ID do alerta", () => {
    assert.equal(requestKeyOf("pedido_com-hifen_uid123"), "pedido_com-hifen");
    assert.equal(requestKeyOf("semuid"), "semuid");
  });
});
