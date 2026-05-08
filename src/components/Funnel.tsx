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

const SIGNIFICANT_DROP = -15;
const SIGNIFICANT_GAIN = 15;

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
  outgoing: ConversionStep | null;
  outgoingIsBottleneck: boolean;
}

function buildRows(funnel: FunnelAnalysis): Row[] {
  const steps = funnel.steps;
  if (steps.length === 0) return [];
  const bnId = funnel.bottleneckStep
    ? `${funnel.bottleneckStep.fromStep}->${funnel.bottleneckStep.toStep}`
    : null;

  const rows: Row[] = [];
  rows.push({
    label: STEP_LABEL[steps[0].fromStep as MetricKey] ?? steps[0].fromStep,
    volume: steps[0].fromVolume,
    outgoing: steps[0],
    outgoingIsBottleneck: bnId === `${steps[0].fromStep}->${steps[0].toStep}`,
  });
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const next = steps[i + 1] ?? null;
    rows.push({
      label: STEP_LABEL[step.toStep as MetricKey] ?? step.toStep,
      volume: step.toVolume,
      outgoing: next,
      outgoingIsBottleneck: next ? bnId === `${next.fromStep}->${next.toStep}` : false,
    });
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
          const change = row.outgoing?.rateChangePct ?? null;
          const isCriticalDrop =
            row.outgoingIsBottleneck && change !== null && change <= SIGNIFICANT_DROP;
          const isSignificantGain = change !== null && change >= SIGNIFICANT_GAIN;

          let conversionColor = 'text-slate-500';
          if (isCriticalDrop) conversionColor = 'text-red-700 font-medium';
          else if (isSignificantGain) conversionColor = 'text-green-700 font-medium';

          return (
            <div key={idx}>
              <div className="grid grid-cols-[160px_1fr_120px] items-center gap-3 py-2">
                <div className="truncate text-sm font-medium text-slate-700">{row.label}</div>
                <div className="h-7 rounded bg-slate-100">
                  <div
                    className="h-7 rounded bg-slate-700"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div className="text-right text-sm tabular-nums text-slate-900">
                  {fmtNumber(row.volume)}
                </div>
              </div>
              {row.outgoing && (
                <div
                  className={`ml-[160px] flex items-center gap-2 pl-3 text-xs ${conversionColor}`}
                >
                  <span>Convierte</span>
                  <span className="tabular-nums">{fmtRate(row.outgoing.rate)}</span>
                  <span className="text-slate-300">·</span>
                  <span className="tabular-nums">
                    {fmtChange(change)} vs mes ant.
                  </span>
                  {isCriticalDrop && (
                    <span className="ml-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-700">
                      punto crítico
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
