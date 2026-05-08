import type { ConversionStep, FunnelAnalysis, MetricKey } from '../types';

interface Props {
  funnel: FunnelAnalysis;
}

const STEP_LABEL: Record<MetricKey, string> = {
  traffic: 'Tráfico',
  leads_created: 'Leads creados',
  leads_qualified: 'Leads calificados',
  deals_created: 'Deals creados',
  deals_won: 'Deals ganados',
  deals_lost: 'Deals perdidos',
  avg_response_time_min: 'Tiempo de respuesta',
  avg_deal_cycle_days: 'Ciclo de deal',
  stale_deals: 'Stale deals',
  support_tickets_opened: 'Tickets de soporte',
  support_avg_resolution_hours: 'Horas de resolución',
};

function fmtRate(rate: number | null): string {
  if (rate === null || Number.isNaN(rate)) return '—';
  const pct = rate * 100;
  if (pct >= 10) return `${Math.round(pct)}%`;
  return `${pct.toFixed(1)}%`;
}

function fmtChange(change: number | null): string {
  if (change === null || Number.isNaN(change)) return '—';
  const sign = change > 0 ? '+' : '';
  const abs = Math.abs(change);
  if (abs >= 10) return `${sign}${Math.round(change)}%`;
  return `${sign}${change.toFixed(1)}%`;
}

function fmtNumber(n: number): string {
  return new Intl.NumberFormat('es').format(Math.round(n));
}

interface Row {
  label: string;
  volume: number;
  isBottleneck: boolean;
  // The conversion AFTER this row (to next row). Null on the last row.
  outgoing: ConversionStep | null;
}

function buildRows(funnel: FunnelAnalysis): Row[] {
  const steps = funnel.steps;
  if (steps.length === 0) return [];
  const bnId = funnel.bottleneckStep
    ? `${funnel.bottleneckStep.fromStep}->${funnel.bottleneckStep.toStep}`
    : null;

  const rows: Row[] = [];
  // first row: fromStep of step[0]
  rows.push({
    label: STEP_LABEL[steps[0].fromStep as MetricKey] ?? steps[0].fromStep,
    volume: steps[0].fromVolume,
    isBottleneck: false,
    outgoing: steps[0],
  });
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const next = steps[i + 1] ?? null;
    rows.push({
      label: STEP_LABEL[step.toStep as MetricKey] ?? step.toStep,
      volume: step.toVolume,
      isBottleneck: bnId === `${step.fromStep}->${step.toStep}`,
      outgoing: next,
    });
  }
  // mark the row whose outgoing is the bottleneck
  for (const row of rows) {
    if (row.outgoing && bnId === `${row.outgoing.fromStep}->${row.outgoing.toStep}`) {
      row.isBottleneck = true;
    }
  }
  return rows;
}

export function Funnel({ funnel }: Props) {
  const rows = buildRows(funnel);
  const maxVolume = Math.max(...rows.map((r) => r.volume), 1);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h3 className="mb-4 text-base font-semibold text-slate-900">Embudo de conversión</h3>
      <div className="space-y-1">
        {rows.map((row, idx) => {
          const widthPct = Math.max((row.volume / maxVolume) * 100, 3);
          const highlight = row.isBottleneck;
          return (
            <div key={idx}>
              <div className="grid grid-cols-[160px_1fr_120px] items-center gap-3 py-2">
                <div className="truncate text-sm font-medium text-slate-700">{row.label}</div>
                <div className="h-7 rounded bg-slate-100">
                  <div
                    className={`h-7 rounded ${highlight ? 'bg-red-500' : 'bg-slate-700'}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div className="text-right text-sm tabular-nums text-slate-900">
                  {fmtNumber(row.volume)}
                </div>
              </div>
              {row.outgoing && (
                <div
                  className={[
                    'ml-[160px] flex items-center gap-2 pl-3 text-xs',
                    row.outgoing.rateChangePct !== null && row.outgoing.rateChangePct < -15
                      ? 'text-red-700'
                      : 'text-slate-500',
                  ].join(' ')}
                >
                  <span className="text-slate-400">↓</span>
                  <span className="tabular-nums">{fmtRate(row.outgoing.rate)}</span>
                  <span className="text-slate-400">·</span>
                  <span className="tabular-nums">{fmtChange(row.outgoing.rateChangePct)} vs mes ant.</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
