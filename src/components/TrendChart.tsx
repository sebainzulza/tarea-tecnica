import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Day, MetricKey, Severity } from '../types';

interface Props {
  days: Day[];
  metric: MetricKey;
  metricLabel: string;
  severity: Severity;
  windowDays?: number;
}

const STROKE: Record<Severity, string> = {
  critical: '#dc2626',
  warning: '#d97706',
  good: '#16a34a',
  neutral: '#475569',
};

function fmtTick(date: string): string {
  const d = new Date(date);
  return d.toLocaleDateString('es', { day: '2-digit', month: 'short' });
}

export function TrendChart({ days, metric, metricLabel, severity, windowDays = 90 }: Props) {
  const slice = days.slice(-windowDays);
  const data = slice.map((d) => ({
    date: d.date,
    value: d.metrics[metric],
  }));

  const stroke = STROKE[severity];

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-base font-semibold text-slate-900">Tendencia: {metricLabel}</h3>
        <span className="text-xs text-slate-500">últimos {slice.length} días</span>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="date"
              tickFormatter={fmtTick}
              tick={{ fontSize: 11, fill: '#64748b' }}
              minTickGap={40}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              width={40}
              allowDecimals={false}
            />
            <Tooltip
              labelFormatter={(label) =>
                new Date(label as string).toLocaleDateString('es', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              }
              formatter={(v) => [(v ?? '—') as string | number, metricLabel]}
              contentStyle={{ fontSize: 12, borderRadius: 6 }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke={stroke}
              strokeWidth={2}
              dot={false}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
