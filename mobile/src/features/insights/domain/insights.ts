/**
 * Painel de indicadores e exportação da equipe (issues #115 e #116). Os números
 * vêm prontos da API (GET /api/admin/metrics), com fórmula e fonte.
 */
export type Indicator = {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  formula: string;
  source: string;
  breakdown?: Record<string, number | null>;
};

export type MetricsReport = {
  generatedAt: string;
  period: { de: string | null; ate: string | null; timeZone: string };
  territory: string | null;
  territories: { id: string; name: string }[];
  indicators: Indicator[];
  series: MetricsSeries;
};

/** Contagens por dia, semana ou mês; `buckets` traz o início de cada faixa. */
export type MetricsSeries = { unit: "day" | "week" | "month"; buckets: string[]; lines: { id: string; values: number[] }[] };
export type ChartData = { id: string; label: string; count: number }[];

export type PeriodPreset = "7d" | "30d" | "90d" | "tudo";
export const PERIOD_OPTIONS: readonly { value: PeriodPreset; label: string }[] = [
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
  { value: "90d", label: "90 dias" },
  { value: "tudo", label: "Tudo" },
];
const PRESET_DAYS: Record<Exclude<PeriodPreset, "tudo">, number> = { "7d": 7, "30d": 30, "90d": 90 };
const DAY_MS = 24 * 60 * 60_000;

/** "AAAA-MM-DD" no fuso dado. */
export function dayKey(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
}

export type Period = { de: string | null; ate: string | null };

const SHORT_MONTHS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."] as const;

/** Mostra o período para pessoas, sem expor o formato interno da API ou o fuso técnico. */
export function formatPeriodLabel(period: Period): string {
  if (!period.de || !period.ate) return "Todo o histórico";
  const read = (value: string) => {
    const parts = value.split("-").map(Number);
    const year = parts[0] ?? 0;
    const month = parts[1] ?? 0;
    const day = parts[2] ?? 0;
    return { year, month: SHORT_MONTHS[month - 1] ?? "", day };
  };
  const start = read(period.de);
  const end = read(period.ate);
  if (start.year === end.year) return `${start.day} ${start.month} a ${end.day} ${end.month} de ${end.year}`;
  return `${start.day} ${start.month} de ${start.year} a ${end.day} ${end.month} de ${end.year}`;
}

/** Últimos N dias contando hoje, no fuso do território. */
export function periodFor(preset: PeriodPreset, now: number, timeZone: string): Period {
  if (preset === "tudo") return { de: null, ate: null };
  return { de: dayKey(now - (PRESET_DAYS[preset] - 1) * DAY_MS, timeZone), ate: dayKey(now, timeZone) };
}

export function metricsQuery(period: Period, territory: string | null): string {
  const params = [
    ...(period.de ? [`de=${period.de}`] : []),
    ...(period.ate ? [`ate=${period.ate}`] : []),
    ...(territory ? [`territorio=${encodeURIComponent(territory)}`] : []),
  ];
  return params.length ? `?${params.join("&")}` : "";
}

const NUMBER = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function formatValue(value: number | null, unit: string): string {
  if (value === null) return "sem dados";
  if (unit === "%") return `${NUMBER.format(value)}%`;
  return `${NUMBER.format(value)} ${unit}`;
}

const BREAKDOWN_LABEL: Record<string, string> = {
  pending: "pendentes",
  liberado: "liberados",
  bloqueado: "bloqueados",
  validated: "validados",
  rejected: "recusados",
  mapeados: "mapeados",
  cadastraram_ponto: "cadastraram o ponto",
  credenciados: "credenciados",
  aprovadas: "aprovadas",
  reprovadas: "reprovadas",
  com_ponto: "com ponto avisado",
  so_contatos: "só contatos",
  acolhida: "acolhida",
  policia: "polícia",
  saude: "saúde",
  familia: "família",
  sem_contato: "sem contato",
  outro: "outro",
  sem_registro: "sem registro",
  em_aberto: "em aberto",
  amostra: "amostra",
  avaliacoes: "avaliações",
  usuaria: "usuárias",
  estabelecimento: "pontos de acolhimento",
  estudante: "estudantes",
};

/** "liberados: 3 · pendentes: 1". */
export function formatBreakdown(breakdown: Record<string, number | null> | undefined): string | null {
  if (!breakdown) return null;
  const parts = Object.entries(breakdown).map(([k, v]) => `${BREAKDOWN_LABEL[k] ?? k}: ${v === null ? "—" : NUMBER.format(v)}`);
  return parts.length ? parts.join(" · ") : null;
}

/** Detalhamento do indicador pronto para gráfico. Valores vazios ficam de fora. */
export function breakdownSlices(indicator: Indicator | undefined): ChartData {
  return Object.entries(indicator?.breakdown ?? {}).flatMap(([id, count]) => {
    const label = BREAKDOWN_LABEL[id] ?? id;
    return count === null ? [] : [{ id, label: label.charAt(0).toUpperCase() + label.slice(1), count }];
  });
}

/** Dia e semana: "5/12" (a semana mostra o dia em que começa). Mês: "dez/26". */
export function bucketLabel(bucket: string, unit: MetricsSeries["unit"]): string {
  const [year = "", month = "1", day = "1"] = bucket.split("-");
  return unit === "month" ? `${(SHORT_MONTHS[Number(month) - 1] ?? "").replace(".", "")}/${year.slice(2)}` : `${Number(day)}/${Number(month)}`;
}

export const UNIT_TEXT: Record<MetricsSeries["unit"], string> = { day: "por dia", week: "por semana", month: "por mês" };

export function seriesData(series: MetricsSeries, id: string): ChartData {
  const values = series.lines.find((l) => l.id === id)?.values ?? [];
  return series.buckets.map((b, i) => ({ id: b, label: bucketLabel(b, series.unit), count: values[i] ?? 0 }));
}

export type ExportDataset = "pontos" | "comercios" | "alertas";
export type ExportFormat = "csv" | "geojson";
export const EXPORT_OPTIONS: readonly { dataset: ExportDataset; label: string }[] = [
  { dataset: "pontos", label: "Pontos de acolhimento" },
  { dataset: "comercios", label: "Pontos registrados" },
  { dataset: "alertas", label: "Pedidos de ajuda por área (agregados)" },
];
