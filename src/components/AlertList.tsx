import type { Insight, Severity } from '../types';

interface Props {
  insights: Insight[];
}

const DOT: Record<Severity, string> = {
  critical: 'bg-red-500',
  warning: 'bg-amber-500',
  good: 'bg-green-500',
  neutral: 'bg-slate-400',
};

const LABEL: Record<Severity, string> = {
  critical: 'Crítico',
  warning: 'Warning',
  good: 'Positivo',
  neutral: 'Neutral',
};

export function AlertList({ insights }: Props) {
  if (insights.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">
        No hay alertas adicionales.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
      {insights.map((ins) => (
        <li key={ins.id} className="flex items-start gap-3 p-4">
          <span
            aria-hidden="true"
            className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${DOT[ins.severity]}`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {LABEL[ins.severity]}
              </span>
              <span className="text-sm font-semibold text-slate-900">{ins.title}</span>
            </div>
            <p className="mt-1 text-sm text-slate-700">{ins.evidence}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
