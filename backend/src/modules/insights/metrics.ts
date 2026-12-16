import type { Territories } from "../../shared/territory/territory.js";
import { computeTrainingStatus, type ProtocolVersionInfo } from "../training/status.js";
import { helpRequests, requestInFilter } from "./exportRows.js";
import { inPeriod, inTerritory, type InsightsFilter } from "./filter.js";
import type { AlertRecord, PointRecord, ReviewRecord, ShopRecord, TrainingResultRecord, UsabilityRecord, UsageRecord } from "./records.js";
import { susScore } from "./sus.js";

/**
 * Indicadores do MVP (issue #116). Cada número sai com a fórmula e a fonte,
 * as mesmas de docs/indicadores.md. Tudo agregado: nenhum registro individual
 * sai daqui.
 */
export type Indicator = {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  formula: string;
  source: string;
  /** Detalhamento (ex.: pontos por situação). */
  breakdown?: Record<string, number | null>;
};

export type MetricsData = {
  points: PointRecord[];
  shops: ShopRecord[];
  alerts: AlertRecord[];
  reviews: ReviewRecord[];
  trainingResults: TrainingResultRecord[];
  usability: UsabilityRecord[];
  usage: UsageRecord[];
  protocol: ProtocolVersionInfo | null;
};

const MINUTE_MS = 60_000;
const round1 = (n: number) => Math.round(n * 10) / 10;
const percent = (part: number, total: number) => (total === 0 ? null : round1((part / total) * 100));
const mean = (values: number[]) => (values.length === 0 ? null : round1(values.reduce((a, b) => a + b, 0) / values.length));

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return round1(s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2);
}

function countBy<T>(items: T[], key: (item: T) => string, keys: readonly string[] = []): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const item of items) out[key(item)] = (out[key(item)] ?? 0) + 1;
  return out;
}

function dayInFilter(day: string, filter: InsightsFilter): boolean {
  return (!filter.fromDay || day >= filter.fromDay) && (!filter.toDay || day <= filter.toDay);
}

const OUTCOMES = ["acolhida", "policia", "saude", "familia", "sem_contato", "outro"] as const;
const PROFILES = ["usuaria", "estabelecimento", "estudante"] as const;

export function computeMetrics(data: MetricsData, territories: Territories, filter: InsightsFilter, now: number): Indicator[] {
  const pointTerritory = new Map(data.points.map((p) => [p.id, territories.idOf(p.territory)]));
  const pointStatus = new Map(data.points.map((p) => [p.id, p.status]));
  const ofPoint = (pointId: string) => inTerritory(pointTerritory.get(pointId) ?? territories.default.id, filter);

  const points = data.points.filter((p) => inTerritory(territories.idOf(p.territory), filter));
  const onMap = points.filter((p) => p.status === "liberado" && computeTrainingStatus(p.training, data.protocol, now).visibleOnMap);
  const created = points.filter((p) => inPeriod(p.createdAt, filter));
  const accredited = points.filter((p) => p.accreditedAt !== null && inPeriod(p.accreditedAt, filter));

  const shops = data.shops.filter((s) => inTerritory(territories.idOf(s.territory), filter) && inPeriod(s.visitedAt, filter));
  const shopsAccredited = shops.filter((s) => s.pointId !== null && pointStatus.get(s.pointId) === "liberado");

  const trainings = data.trainingResults.filter((t) => ofPoint(t.pointId) && inPeriod(t.at, filter));
  const passed = trainings.filter((t) => t.type === "concluida").length;
  const failed = trainings.length - passed;

  const requests = helpRequests(data.alerts, data.points, territories, filter.timeZone).filter((r) => requestInFilter(r, filter));
  const alertDocs = requests.flatMap((r) => r.docs);
  const closed = alertDocs.filter((a) => a.status === "closed");
  const ackMinutes = alertDocs.flatMap((a) => (a.createdAt !== null && a.acknowledgedAt !== null && a.acknowledgedAt >= a.createdAt ? [(a.acknowledgedAt - a.createdAt) / MINUTE_MS] : []));
  const closeMinutes = closed.flatMap((a) => {
    if (a.minutesToClose !== null) return [a.minutesToClose];
    return a.createdAt !== null && a.closedAt !== null && a.closedAt >= a.createdAt ? [(a.closedAt - a.createdAt) / MINUTE_MS] : [];
  });

  const reviews = data.reviews.filter((r) => ofPoint(r.pointId) && inPeriod(r.createdAt, filter));

  const usage = data.usage.filter((u) => inTerritory(u.territory, filter) && dayInFilter(u.day, filter));
  const sum = (key: "mapOpens" | "routesStarted") => usage.reduce((acc, u) => acc + u[key], 0);

  const surveys = data.usability.filter((u) => inTerritory(territories.idOf(u.territory), filter) && inPeriod(u.createdAt, filter));
  const scores = surveys.flatMap((u) => {
    const score = susScore(u.answers);
    return score === null ? [] : [{ profile: u.profile, score }];
  });

  return [
    {
      id: "pontos_por_situacao",
      label: "Pontos cadastrados por situação",
      value: points.length,
      unit: "pontos",
      formula: "Contagem de points por status (pendente, liberado, bloqueado). Situação de hoje; não depende do período.",
      source: "Firestore points/{id}.status",
      breakdown: countBy(points, (p) => p.status, ["pending", "liberado", "bloqueado"]),
    },
    {
      id: "pontos_no_mapa",
      label: "Pontos visíveis no mapa hoje",
      value: onMap.length,
      unit: "pontos",
      formula: "Pontos liberados com a formação em dia ou dentro do prazo de atualização.",
      source: "Firestore points/{id}.status e points/{id}.training; protocolo em training/current",
    },
    {
      id: "pontos_cadastrados_periodo",
      label: "Cadastros de pontos de acolhimento no período",
      value: created.length,
      unit: "pontos",
      formula: "Pontos com createdAt dentro do período.",
      source: "Firestore points/{id}.createdAt",
    },
    {
      id: "credenciamentos_periodo",
      label: "Credenciamentos no período",
      value: accredited.length,
      unit: "pontos",
      formula: "Pontos cuja decisão \"liberado\" mais recente caiu no período.",
      source: "Firestore points/{id}/decisions (status = liberado, at)",
    },
    {
      id: "comercios_mapeados",
      label: "Pontos registrados pela equipe",
      value: shops.length,
      unit: "pontos",
      formula: "Visitas de campo com visitedAt no período, por situação da validação cruzada.",
      source: "Firestore mappedShops/{id}.visitedAt e status",
      breakdown: countBy(shops, (s) => s.status, ["pending", "validated", "rejected"]),
    },
    {
      id: "taxa_adesao",
      label: "Taxa de adesão (mapeados que viraram pontos credenciados)",
      value: percent(shopsAccredited.length, shops.length),
      unit: "%",
      formula: "Pontos registrados no período ligados a um ponto liberado ÷ pontos registrados no período × 100.",
      source: "Firestore mappedShops/{id}.pointUid e points/{pointUid}.status",
      breakdown: { mapeados: shops.length, cadastraram_ponto: shops.filter((s) => s.pointId !== null).length, credenciados: shopsAccredited.length },
    },
    {
      id: "formacoes",
      label: "Provas da formação no período",
      value: trainings.length,
      unit: "provas",
      formula: "Eventos \"concluida\" (aprovada) e \"reprovada\" da trilha de formação no período.",
      source: "Firestore points/{id}/trainingEvents (type, at)",
      breakdown: { aprovadas: passed, reprovadas: failed },
    },
    {
      id: "taxa_aprovacao_formacao",
      label: "Aprovação na formação",
      value: percent(passed, trainings.length),
      unit: "%",
      formula: "Provas aprovadas ÷ provas enviadas no período × 100.",
      source: "Firestore points/{id}/trainingEvents",
    },
    {
      id: "pedidos_de_ajuda",
      label: "Pedidos de ajuda",
      value: requests.length,
      unit: "pedidos",
      formula: "Pedidos distintos no período (o mesmo pedido para o ponto e para contatos conta uma vez).",
      source: "Firestore alerts (chave do pedido no ID do documento, createdAt ou createdMonth)",
      breakdown: countBy(requests, (r) => (r.docs.some((d) => d.toType === "company") ? "com_ponto" : "so_contatos"), ["com_ponto", "so_contatos"]),
    },
    {
      id: "alertas_por_desfecho",
      label: "Alertas por desfecho",
      value: alertDocs.length,
      unit: "alertas",
      formula: "Alertas (um por destinatário) dos pedidos do período, pelo outcomeType registrado ao encerrar; os não encerrados contam em \"em_aberto\".",
      source: "Firestore alerts/{id}.status e outcomeType",
      breakdown: { ...countBy(closed, (a) => a.outcomeType ?? "sem_registro", OUTCOMES), em_aberto: alertDocs.length - closed.length },
    },
    {
      id: "tempo_ate_atendimento",
      label: "Tempo até \"Estou atendendo\" (mediana)",
      value: median(ackMinutes),
      unit: "min",
      formula: "Mediana de acknowledgedAt − createdAt dos alertas do período que foram marcados como em atendimento.",
      source: "Firestore alerts/{id}.createdAt e acknowledgedAt (gravado desde a issue #116)",
      breakdown: { amostra: ackMinutes.length },
    },
    {
      id: "tempo_ate_encerrar",
      label: "Tempo até encerrar o alerta (mediana)",
      value: median(closeMinutes),
      unit: "min",
      formula: "Mediana de closedAt − createdAt dos alertas encerrados do período (minutesToClose nos anonimizados).",
      source: "Firestore alerts/{id}.createdAt, closedAt e minutesToClose",
      breakdown: { amostra: closeMinutes.length },
    },
    {
      id: "nota_media_pontos",
      label: "Nota média dos pontos",
      value: mean(reviews.map((r) => r.rating)),
      unit: "de 5",
      formula: "Média das notas (1 a 5) das avaliações feitas no período.",
      source: "Firestore points/{id}/reviews (rating, createdAt)",
      breakdown: { avaliacoes: reviews.length },
    },
    {
      id: "aberturas_mapa",
      label: "Aberturas do mapa no app",
      value: sum("mapOpens"),
      unit: "aberturas",
      formula: "Soma dos contadores diários anônimos de abertura do mapa nos dias do período.",
      source: "Firestore usageDaily/{dia}_{território}.mapOpens (POST /api/usage, sem identificação)",
    },
    {
      id: "rotas_iniciadas",
      label: "Rotas a pé iniciadas no app",
      value: sum("routesStarted"),
      unit: "rotas",
      formula: "Soma dos contadores diários anônimos de modo GPS iniciado nos dias do período.",
      source: "Firestore usageDaily/{dia}_{território}.routesStarted (POST /api/usage, sem identificação)",
    },
    {
      id: "respostas_usabilidade",
      label: "Respostas do questionário de usabilidade",
      value: surveys.length,
      unit: "respostas",
      formula: "Questionários enviados no período, por perfil.",
      source: "Firestore usabilitySurveys (sem uid)",
      breakdown: countBy(surveys, (s) => s.profile, PROFILES),
    },
    {
      id: "nota_sus",
      label: "Nota SUS média",
      value: mean(scores.map((s) => s.score)),
      unit: "de 100",
      formula: "Média da nota SUS: ((soma de (resposta − 1) nos itens ímpares + soma de (5 − resposta) nos pares) × 2,5). Referência: 68.",
      source: "Firestore usabilitySurveys.answers",
      breakdown: Object.fromEntries(PROFILES.map((p) => [p, mean(scores.filter((s) => s.profile === p).map((s) => s.score))])),
    },
  ];
}
