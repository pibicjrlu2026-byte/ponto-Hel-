import React, { useState, useMemo } from 'react';
import {
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Tooltip,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid
} from 'recharts';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui';
import { AttendanceOutcome } from '../services/db';
import { BarChart3Icon, PieChartIcon, ShieldCheckIcon, AlertTriangleIcon, SirenIcon, InfoIcon } from './icons';

interface PartnerOccurrencesChartCardProps {
    outcomes: AttendanceOutcome[];
    className?: string;
}

interface OutcomeCategoryConfig {
    key: 'vitima_segura' | 'policia_acionada' | 'falso_alarme' | 'outro';
    label: string;
    shortLabel: string;
    color: string;
    lightBg: string;
    darkBg: string;
    textColor: string;
    icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactElement;
}

const CATEGORY_CONFIG: OutcomeCategoryConfig[] = [
    {
        key: 'vitima_segura',
        label: 'Vítima Segura / Acolhida',
        shortLabel: 'Vítima Segura',
        color: '#10B981', // Emerald
        lightBg: 'bg-emerald-50 border-emerald-200',
        darkBg: 'dark:bg-emerald-950/40 dark:border-emerald-800/60',
        textColor: 'text-emerald-700 dark:text-emerald-300',
        icon: ShieldCheckIcon
    },
    {
        key: 'falso_alarme',
        label: 'Falso Alarme / Engano',
        shortLabel: 'Falso Alarme',
        color: '#F59E0B', // Amber
        lightBg: 'bg-amber-50 border-amber-200',
        darkBg: 'dark:bg-amber-950/40 dark:border-amber-800/60',
        textColor: 'text-amber-700 dark:text-amber-300',
        icon: AlertTriangleIcon
    },
    {
        key: 'policia_acionada',
        label: 'Polícia / Emergência Acionada',
        shortLabel: 'Polícia Acionada',
        color: '#3B82F6', // Blue
        lightBg: 'bg-blue-50 border-blue-200',
        darkBg: 'dark:bg-blue-950/40 dark:border-blue-800/60',
        textColor: 'text-blue-700 dark:text-blue-300',
        icon: SirenIcon
    },
    {
        key: 'outro',
        label: 'Outros Desfechos',
        shortLabel: 'Outro',
        color: '#8B5CF6', // Purple
        lightBg: 'bg-purple-50 border-purple-200',
        darkBg: 'dark:bg-purple-950/40 dark:border-purple-800/60',
        textColor: 'text-purple-700 dark:text-purple-300',
        icon: InfoIcon
    }
];

export const PartnerOccurrencesChartCard: React.FC<PartnerOccurrencesChartCardProps> = ({
    outcomes,
    className
}) => {
    const [chartMode, setChartMode] = useState<'donut' | 'bar'>('donut');
    const [demoMode, setDemoMode] = useState(false);

    // Gera lista de meses disponíveis
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);

    // Mapeia opções de meses (últimos 6 meses)
    const monthOptions = useMemo(() => {
        const options: { value: string; label: string }[] = [];
        const base = new Date();
        for (let i = 0; i < 6; i++) {
            const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
            const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const label = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            // Capitalizar primeiro caractere
            const capitalized = label.charAt(0).toUpperCase() + label.slice(1);
            options.push({ value: val, label: capitalized });
        }
        return options;
    }, []);

    // Se estiver em modo demonstração e não houver dados reais suficientes
    const activeOutcomes = useMemo(() => {
        if (demoMode) {
            // Conjunto ilustrativo para demonstração das estatísticas
            return [
                { id: 'd1', companyId: 'c1', alertId: 'a1', outcomeType: 'vitima_segura' as const, timestamp: `${selectedMonth}-05T14:30:00Z` },
                { id: 'd2', companyId: 'c1', alertId: 'a2', outcomeType: 'vitima_segura' as const, timestamp: `${selectedMonth}-08T18:10:00Z` },
                { id: 'd3', companyId: 'c1', alertId: 'a3', outcomeType: 'vitima_segura' as const, timestamp: `${selectedMonth}-14T21:40:00Z` },
                { id: 'd4', companyId: 'c1', alertId: 'a4', outcomeType: 'falso_alarme' as const, timestamp: `${selectedMonth}-17T11:20:00Z` },
                { id: 'd5', companyId: 'c1', alertId: 'a5', outcomeType: 'falso_alarme' as const, timestamp: `${selectedMonth}-20T19:05:00Z` },
                { id: 'd6', companyId: 'c1', alertId: 'a6', outcomeType: 'policia_acionada' as const, timestamp: `${selectedMonth}-22T23:15:00Z` },
                { id: 'd7', companyId: 'c1', alertId: 'a7', outcomeType: 'vitima_segura' as const, timestamp: `${selectedMonth}-26T16:50:00Z` },
                { id: 'd8', companyId: 'c1', alertId: 'a8', outcomeType: 'outro' as const, timestamp: `${selectedMonth}-28T12:00:00Z` },
            ];
        }
        return outcomes;
    }, [outcomes, demoMode, selectedMonth]);

    // Filtrar ocorrências pelo mês selecionado
    const monthFilteredOutcomes = useMemo(() => {
        return activeOutcomes.filter(outcome => {
            if (!outcome.timestamp) return false;
            const date = new Date(outcome.timestamp);
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            return key === selectedMonth;
        });
    }, [activeOutcomes, selectedMonth]);

    // Contabilizar cada categoria
    const { counts, total } = useMemo(() => {
        const c: Record<string, number> = {
            vitima_segura: 0,
            falso_alarme: 0,
            policia_acionada: 0,
            outro: 0
        };

        monthFilteredOutcomes.forEach(o => {
            if (c[o.outcomeType] !== undefined) {
                c[o.outcomeType]++;
            } else {
                c.outro++;
            }
        });

        const sum = monthFilteredOutcomes.length;
        return { counts: c, total: sum };
    }, [monthFilteredOutcomes]);

    // Dados para o Recharts
    const chartData = useMemo(() => {
        return CATEGORY_CONFIG.map(cat => {
            const count = counts[cat.key] || 0;
            const percentage = total > 0 ? ((count / total) * 100).toFixed(1) : '0';
            return {
                name: cat.shortLabel,
                fullName: cat.label,
                key: cat.key,
                value: count,
                percentage: `${percentage}%`,
                color: cat.color
            };
        });
    }, [counts, total]);

    // Dados com valor > 0 para o Donut Chart
    const pieData = useMemo(() => {
        return chartData.filter(d => d.value > 0);
    }, [chartData]);

    const currentMonthLabel = monthOptions.find(m => m.value === selectedMonth)?.label || selectedMonth;

    return (
        <Card className={className}>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4">
                <div>
                    <CardTitle className="flex items-center gap-2 text-xl font-bold">
                        <PieChartIcon className="w-5 h-5 text-primary" />
                        Distribuição de Ocorrências no Mês
                    </CardTitle>
                    <CardDescription className="mt-1">
                        Proporção de desfechos (ex: Vítima Segura vs. Falso Alarme) atendidos no estabelecimento.
                    </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Seletor do Mês */}
                    <div className="relative">
                        <select
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(e.target.value)}
                            className="h-9 rounded-lg border border-input bg-background/80 px-3 py-1 text-xs font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
                        >
                            {monthOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Alternador de Tipo de Gráfico */}
                    <div className="flex rounded-lg border border-input bg-muted/40 p-0.5">
                        <button
                            type="button"
                            onClick={() => setChartMode('donut')}
                            title="Gráfico Donut / Circular"
                            className={`p-1.5 rounded-md text-xs font-medium transition-colors ${
                                chartMode === 'donut'
                                    ? 'bg-background shadow-xs text-primary font-bold'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <PieChartIcon className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setChartMode('bar')}
                            title="Gráfico de Barras"
                            className={`p-1.5 rounded-md text-xs font-medium transition-colors ${
                                chartMode === 'bar'
                                    ? 'bg-background shadow-xs text-primary font-bold'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <BarChart3Icon className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </CardHeader>

            <CardContent className="space-y-6 pt-2">
                {/* Indicadores Resumo / KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {CATEGORY_CONFIG.map(cat => {
                        const count = counts[cat.key] || 0;
                        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                        const Icon = cat.icon;
                        return (
                            <div 
                                key={cat.key} 
                                className={`p-3 rounded-xl border transition-all ${cat.lightBg} ${cat.darkBg}`}
                            >
                                <div className="flex items-center justify-between mb-1.5">
                                    <span className="text-xs font-medium text-muted-foreground truncate" title={cat.label}>
                                        {cat.shortLabel}
                                    </span>
                                    <Icon className={`w-4 h-4 ${cat.textColor}`} />
                                </div>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-xl font-extrabold">{count}</span>
                                    <span className="text-xs font-semibold text-muted-foreground">
                                        ({pct}%)
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Área do Gráfico */}
                {total === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 px-4 text-center rounded-2xl border border-dashed bg-secondary/15">
                        <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-3">
                            <PieChartIcon className="w-6 h-6" />
                        </div>
                        <h4 className="font-semibold text-base">Nenhum atendimento finalizado em {currentMonthLabel}</h4>
                        <p className="text-xs text-muted-foreground max-w-md mt-1 mb-4">
                            Quando a empresa finalizar uma ocorrência na lista de alertas com desfecho (como Vítima Segura ou Falso Alarme), a distribuição gráfica aparecerá aqui em tempo real.
                        </p>
                        <button
                            type="button"
                            onClick={() => setDemoMode(true)}
                            className="text-xs bg-primary/10 hover:bg-primary/20 text-primary font-semibold px-3 py-1.5 rounded-lg border border-primary/20 transition-colors"
                        >
                            Visualizar com Dados de Exemplo
                        </button>
                    </div>
                ) : (
                    <div className="relative">
                        <div className="h-[280px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                {chartMode === 'donut' ? (
                                    <PieChart>
                                        <Pie
                                            data={pieData}
                                            dataKey="value"
                                            nameKey="name"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={65}
                                            outerRadius={95}
                                            paddingAngle={4}
                                            animationDuration={600}
                                        >
                                            {pieData.map((entry, index) => (
                                                <Cell 
                                                    key={`cell-${index}`} 
                                                    fill={entry.color} 
                                                    stroke="currentColor"
                                                    strokeWidth={2}
                                                    className="stroke-card"
                                                />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            content={({ active, payload }) => {
                                                if (active && payload && payload.length) {
                                                    const data = payload[0].payload;
                                                    return (
                                                        <div className="rounded-xl border border-border/60 bg-card/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs">
                                                            <div className="flex items-center gap-2 font-bold mb-1 text-foreground">
                                                                <span 
                                                                    className="w-2.5 h-2.5 rounded-full inline-block" 
                                                                    style={{ backgroundColor: data.color }} 
                                                                />
                                                                {data.fullName}
                                                            </div>
                                                            <div className="text-muted-foreground flex justify-between gap-4">
                                                                <span>Ocorrências:</span>
                                                                <span className="font-extrabold text-foreground">{data.value}</span>
                                                            </div>
                                                            <div className="text-muted-foreground flex justify-between gap-4">
                                                                <span>Proporção no mês:</span>
                                                                <span className="font-extrabold text-foreground">{data.percentage}</span>
                                                            </div>
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            }}
                                        />
                                    </PieChart>
                                ) : (
                                    <BarChart 
                                        data={chartData}
                                        margin={{ top: 15, right: 15, left: -10, bottom: 25 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                                        <XAxis 
                                            dataKey="name" 
                                            tick={{ fontSize: 11 }}
                                            interval={0}
                                            tickLine={false}
                                        />
                                        <YAxis 
                                            allowDecimals={false}
                                            tick={{ fontSize: 11 }}
                                            tickLine={false}
                                            axisLine={false}
                                        />
                                        <Tooltip
                                            content={({ active, payload }) => {
                                                if (active && payload && payload.length) {
                                                    const data = payload[0].payload;
                                                    return (
                                                        <div className="rounded-xl border border-border/60 bg-card/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs">
                                                            <div className="flex items-center gap-2 font-bold mb-1 text-foreground">
                                                                <span 
                                                                    className="w-2.5 h-2.5 rounded-full inline-block" 
                                                                    style={{ backgroundColor: data.color }} 
                                                                />
                                                                {data.fullName}
                                                            </div>
                                                            <div className="text-muted-foreground flex justify-between gap-4">
                                                                <span>Total registrado:</span>
                                                                <span className="font-extrabold text-foreground">{data.value}</span>
                                                            </div>
                                                            <div className="text-muted-foreground flex justify-between gap-4">
                                                                <span>Participação:</span>
                                                                <span className="font-extrabold text-foreground">{data.percentage}</span>
                                                            </div>
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            }}
                                        />
                                        <Bar 
                                            dataKey="value" 
                                            radius={[6, 6, 0, 0]}
                                            maxBarSize={45}
                                            animationDuration={600}
                                        >
                                            {chartData.map((entry, index) => (
                                                <Cell key={`bar-${index}`} fill={entry.color} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                )}
                            </ResponsiveContainer>

                            {/* Informação no centro do Donut */}
                            {chartMode === 'donut' && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                    <span className="text-2xl font-black tracking-tight">{total}</span>
                                    <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                                        Total
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Legenda Informativa */}
                        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-3 border-t text-xs">
                            {CATEGORY_CONFIG.map(cat => {
                                const count = counts[cat.key] || 0;
                                const pct = total > 0 ? ((count / total) * 100).toFixed(0) : '0';
                                return (
                                    <div key={cat.key} className="flex items-center gap-1.5">
                                        <span 
                                            className="w-3 h-3 rounded-full shrink-0" 
                                            style={{ backgroundColor: cat.color }} 
                                        />
                                        <span className="font-medium">{cat.label}:</span>
                                        <span className="font-bold text-foreground">
                                            {count} <span className="text-muted-foreground font-normal">({pct}%)</span>
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Banner de Demonstração (se ativado) */}
                {demoMode && (
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-primary/10 border border-primary/20 text-xs">
                        <span className="text-primary font-medium flex items-center gap-1.5">
                            <InfoIcon className="w-3.5 h-3.5" />
                            Exibindo simulação de ocorrências para visualização do gráfico.
                        </span>
                        <button
                            type="button"
                            onClick={() => setDemoMode(false)}
                            className="text-primary font-bold hover:underline ml-2"
                        >
                            Voltar para dados reais
                        </button>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};
