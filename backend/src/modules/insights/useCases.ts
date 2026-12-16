import type { Clock } from "../../shared/clock.js";
import type { Territories } from "../../shared/territory/territory.js";
import { dayKey } from "../../shared/territory/zonedTime.js";
import type { AdminDirectory } from "../account/ports.js";
import { alertRows, EXPORT_COLUMNS, pointRows, shopRows, type ExportRow } from "./exportRows.js";
import { createExportToken, EXPORT_LINK_TTL_MS, type ExportRequest } from "./exportLink.js";
import { parseFilter, type FilterInput, type InsightsFilter } from "./filter.js";
import { toCsv, toGeoJson } from "./formats.js";
import { InsightsRejectedError } from "./insightsError.js";
import { computeMetrics, type Indicator } from "./metrics.js";
import { computeSeries, type MetricsSeries } from "./series.js";
import type { InsightsSource, UsageCounter, UsageEvent } from "./ports.js";

export type ExportFile = { filename: string; contentType: string; body: string };

const CONTENT_TYPE = { csv: "text/csv; charset=utf-8", geojson: "application/geo+json; charset=utf-8" } as const;

async function requireAdmin(admins: AdminDirectory, uid: string): Promise<void> {
  if (!(await admins.isAdmin(uid))) throw new InsightsRejectedError("not_admin");
}

function filterOrThrow(input: FilterInput, territories: Territories): InsightsFilter {
  const filter = parseFilter(input, territories);
  if (!filter) throw new InsightsRejectedError("invalid_filter");
  return filter;
}

/** Exporta a base territorial sem dados pessoais (issue #115). Só a equipe. */
export class ExportTerritorialBase {
  constructor(
    private readonly admins: AdminDirectory,
    private readonly source: InsightsSource,
    private readonly territories: Territories,
    private readonly clock: Clock,
  ) {}

  /** Link de download de 10 minutos para abrir no navegador. */
  async link(uid: string, request: ExportRequest, secret: string): Promise<{ path: string; expiresAt: number }> {
    await requireAdmin(this.admins, uid);
    filterOrThrow(request, this.territories);
    const expiresAt = this.clock.now() + EXPORT_LINK_TTL_MS;
    const token = createExportToken({ ...request, uid, exp: expiresAt }, secret);
    return { path: `/api/admin/export?token=${token}`, expiresAt };
  }

  async execute(uid: string, request: ExportRequest): Promise<ExportFile> {
    await requireAdmin(this.admins, uid);
    const filter = filterOrThrow(request, this.territories);
    const rows = await this.rows(request.dataset, filter);
    const columns = EXPORT_COLUMNS[request.dataset];
    const body = request.format === "csv" ? toCsv(columns, rows) : toGeoJson(rows);
    const stamp = dayKey(this.clock.now(), filter.timeZone);
    const scope = filter.territory ?? "todos";
    return { filename: `ponto-helo-${request.dataset}-${scope}-${stamp}.${request.format}`, contentType: CONTENT_TYPE[request.format], body };
  }

  private async rows(dataset: ExportRequest["dataset"], filter: InsightsFilter): Promise<ExportRow[]> {
    const points = await this.source.points();
    if (dataset === "pontos") return pointRows(points, await this.source.currentProtocol(), this.territories, filter, this.clock.now());
    if (dataset === "comercios") return shopRows(await this.source.mappedShops(), points, this.territories, filter);
    return alertRows(await this.source.alerts(), points, this.territories, filter);
  }
}

export type MetricsReport = {
  generatedAt: number;
  period: { de: string | null; ate: string | null; timeZone: string };
  territory: string | null;
  territories: { id: string; name: string }[];
  indicators: Indicator[];
  series: MetricsSeries;
};

/** Painel de indicadores do MVP (issue #116). Só a equipe. */
export class GetMetrics {
  constructor(
    private readonly admins: AdminDirectory,
    private readonly source: InsightsSource,
    private readonly territories: Territories,
    private readonly clock: Clock,
  ) {}

  async execute(uid: string, input: FilterInput): Promise<MetricsReport> {
    await requireAdmin(this.admins, uid);
    const filter = filterOrThrow(input, this.territories);
    const [points, shops, alerts, reviews, trainingResults, usability, usage, protocol] = await Promise.all([
      this.source.points(),
      this.source.mappedShops(),
      this.source.alerts(),
      this.source.reviews(),
      this.source.trainingResults(),
      this.source.usability(),
      this.source.usage(),
      this.source.currentProtocol(),
    ]);
    const now = this.clock.now();
    const data = { points, shops, alerts, reviews, trainingResults, usability, usage, protocol };
    return {
      generatedAt: now,
      period: { de: filter.fromDay, ate: filter.toDay, timeZone: filter.timeZone },
      territory: filter.territory,
      territories: this.territories.all.map((t) => ({ id: t.id, name: t.name })),
      indicators: computeMetrics(data, this.territories, filter, now),
      series: computeSeries(data, this.territories, filter, now),
    };
  }
}

const USAGE_EVENTS: Record<string, UsageEvent> = { mapa_aberto: "mapOpens", rota_iniciada: "routesStarted" };

export type UsageInput = { event: UsageEvent; territory: string };

/** Lê { evento, territorio }; território desconhecido conta no padrão. null se o evento não existe. */
export function parseUsage(raw: unknown, territories: Territories): UsageInput | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { evento, territorio } = raw as Record<string, unknown>;
  const event = typeof evento === "string" ? USAGE_EVENTS[evento] : undefined;
  if (!event) return null;
  return { event, territory: (territories.byId(typeof territorio === "string" ? territorio : null) ?? territories.default).id };
}

/** Soma 1 no contador do dia (no fuso do território). Não guarda quem, de onde nem quando exatamente. */
export class RecordUsage {
  constructor(
    private readonly counter: UsageCounter,
    private readonly territories: Territories,
    private readonly clock: Clock,
  ) {}

  async execute({ event, territory }: UsageInput): Promise<void> {
    const timeZone = (this.territories.byId(territory) ?? this.territories.default).timeZone;
    await this.counter.increment(dayKey(this.clock.now(), timeZone), territory, event);
  }
}
