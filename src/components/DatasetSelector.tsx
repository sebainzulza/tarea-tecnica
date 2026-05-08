import type { DatasetKey } from '../types';

interface Props {
  value: DatasetKey;
  onChange: (key: DatasetKey) => void;
}

const KEYS: DatasetKey[] = ['A', 'B', 'C', 'D'];

export function DatasetSelector({ value, onChange }: Props) {
  return (
    <div
      role="tablist"
      aria-label="Seleccionar dataset"
      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
    >
      {KEYS.map((key) => {
        const active = key === value;
        return (
          <button
            key={key}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={[
              'min-w-[44px] rounded-md px-4 py-1.5 text-sm font-semibold transition-colors',
              active
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-800',
            ].join(' ')}
          >
            {key}
          </button>
        );
      })}
    </div>
  );
}
