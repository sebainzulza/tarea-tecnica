import type { Insight, Severity } from '../types';

interface Props {
  insight: Insight | null;
}

const STYLES: Record<Severity, { card: string; chip: string; icon: string; label: string }> = {
  critical: {
    card: 'bg-red-50 border-red-200',
    chip: 'bg-red-100 text-red-800',
    icon: 'text-red-600',
    label: 'Crítico',
  },
  warning: {
    card: 'bg-amber-50 border-amber-200',
    chip: 'bg-amber-100 text-amber-800',
    icon: 'text-amber-600',
    label: 'Warning',
  },
  good: {
    card: 'bg-green-50 border-green-200',
    chip: 'bg-green-100 text-green-800',
    icon: 'text-green-600',
    label: 'Positivo',
  },
  neutral: {
    card: 'bg-slate-50 border-slate-200',
    chip: 'bg-slate-100 text-slate-700',
    icon: 'text-slate-500',
    label: 'Neutral',
  },
};

function SeverityIcon({ severity }: { severity: Severity }) {
  const cls = `h-6 w-6 flex-none ${STYLES[severity].icon}`;
  if (severity === 'good') {
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.707-9.293a1 1 0 0 0-1.414-1.414L9 10.586 7.707 9.293a1 1 0 0 0-1.414 1.414l2 2a1 1 0 0 0 1.414 0l4-4Z"
          clipRule="evenodd"
        />
      </svg>
    );
  }
  if (severity === 'neutral') {
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 0-2 0v4a1 1 0 0 0 .293.707l2.828 2.829a1 1 0 1 0 1.415-1.415L11 9.586V6Z"
          clipRule="evenodd"
        />
      </svg>
    );
  }
  // critical / warning
  return (
    <svg className={cls} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.672 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 6a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 6Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function DiagnosisCard({ insight }: Props) {
  if (!insight) {
    const s = STYLES.neutral;
    return (
      <div className={`rounded-xl border p-6 ${s.card}`}>
        <div className="flex items-start gap-4">
          <SeverityIcon severity="neutral" />
          <div>
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${s.chip}`}
            >
              {s.label}
            </span>
            <h2 className="mt-2 text-xl font-semibold text-slate-900">
              Operación estable
            </h2>
            <p className="mt-2 text-slate-700">
              No hay alertas significativas en los últimos 30 días. Los cambios observados están
              dentro de la variabilidad natural del negocio.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const s = STYLES[insight.severity];
  return (
    <div className={`rounded-xl border p-6 ${s.card}`}>
      <div className="flex items-start gap-4">
        <SeverityIcon severity={insight.severity} />
        <div className="min-w-0">
          <span
            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${s.chip}`}
          >
            {s.label}
          </span>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">{insight.title}</h2>
          <p className="mt-2 text-slate-800">{insight.evidence}</p>
          <p className="mt-3 text-sm text-slate-700">
            <span className="font-medium text-slate-900">Acción:</span> {insight.recommendation}
          </p>
        </div>
      </div>
    </div>
  );
}
