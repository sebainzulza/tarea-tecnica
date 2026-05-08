import { useMemo, useState } from 'react';
import metricsRaw from './data/metrics.json';
import type { DatasetKey, MetricKey, MetricsFile } from './types';
import { analyzeDataset } from './lib/analysis';
import { generateInsights } from './lib/insights';
import { DatasetSelector } from './components/DatasetSelector';
import { DiagnosisCard } from './components/DiagnosisCard';
import { AlertList } from './components/AlertList';
import { Funnel } from './components/Funnel';
import { TrendChart } from './components/TrendChart';

const metricsFile = metricsRaw as MetricsFile;

const METRIC_LABELS: Record<MetricKey, string> = {
  traffic: 'Tráfico',
  leads_created: 'Leads creados',
  leads_qualified: 'Leads calificados',
  deals_created: 'Deals creados',
  deals_won: 'Deals ganados',
  deals_lost: 'Deals perdidos',
  avg_response_time_min: 'Tiempo de respuesta (min)',
  avg_deal_cycle_days: 'Ciclo de deal (días)',
  stale_deals: 'Stale deals',
  support_tickets_opened: 'Tickets de soporte',
  support_avg_resolution_hours: 'Horas de resolución soporte',
};

function App() {
  const [datasetKey, setDatasetKey] = useState<DatasetKey>('A');

  const dataset = metricsFile[datasetKey];
  const analysis = useMemo(() => analyzeDataset(dataset, datasetKey), [dataset, datasetKey]);
  const insights = useMemo(() => generateInsights(analysis), [analysis]);

  const primary = insights[0] ?? null;
  const rest = insights.slice(1);

  const trendMetric: MetricKey = primary?.affectedMetric ?? 'deals_won';
  const trendSeverity = primary?.severity ?? 'neutral';
  const trendLabel = METRIC_LABELS[trendMetric];

  const recentEnd = dataset.metadata.end_date;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Reporte ejecutivo · Ventas B2B
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Comparación: últimos 30 días vs los 30 anteriores · cierre {recentEnd}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Dataset
            </span>
            <DatasetSelector value={datasetKey} onChange={setDatasetKey} />
          </div>
        </header>

        <main className="space-y-6">
          <DiagnosisCard insight={primary} />

          {rest.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-medium uppercase tracking-wide text-slate-500">
                Otras alertas
              </h2>
              <AlertList insights={rest} />
            </section>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Funnel funnel={analysis.funnel} />
            <TrendChart
              days={dataset.days}
              metric={trendMetric}
              metricLabel={trendLabel}
              severity={trendSeverity}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
