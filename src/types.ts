/* ===== ESTRUCTURA RAW DEL JSON (lo que viene del archivo) ===== */

export type MetricKey =
  | 'traffic'
  | 'leads_created'
  | 'leads_qualified'
  | 'deals_created'
  | 'deals_won'
  | 'deals_lost'
  | 'avg_response_time_min'
  | 'avg_deal_cycle_days'
  | 'stale_deals'
  | 'support_tickets_opened'
  | 'support_avg_resolution_hours';

export interface MetricMetadata {
  key: MetricKey;
  label: string;
  unit: string;
  direction: 'higher_is_better' | 'lower_is_better';
  description: string;
}

export type DailyMetrics = Record<MetricKey, number | null>;

export interface Day {
  date: string;
  metrics: DailyMetrics;
}

export interface DatasetMetadata {
  start_date: string;
  end_date: string;
  days: number;
  metrics: MetricMetadata[];
}

export interface Dataset {
  metadata: DatasetMetadata;
  days: Day[];
}

export interface MetricsFile {
  A: Dataset;
  B: Dataset;
  C: Dataset;
  D: Dataset;
}

export type DatasetKey = 'A' | 'B' | 'C' | 'D';

/* ===== TIPOS DERIVADOS (lo que tu lógica calcula) ===== */

export interface WindowStats {
  metric: MetricKey;
  sum: number;
  mean: number | null;
  count: number;
  nullCount: number;
}

export interface WindowComparison {
  metric: MetricKey;
  recent: WindowStats;
  previous: WindowStats;
  changePct: number | null;
  changeAbsolute: number | null;
}

export interface ConversionStep {
  fromStep: string;
  toStep: string;
  fromVolume: number;
  toVolume: number;
  rate: number | null;
  ratePrevious: number | null;
  rateChangePct: number | null;
}

export interface FunnelAnalysis {
  steps: ConversionStep[];
  bottleneckStep: ConversionStep | null;
}

/* ===== INSIGHTS (lo que las reglas generan) ===== */

export type Severity = 'critical' | 'warning' | 'good' | 'neutral';

export interface Insight {
  id: string;
  severity: Severity;
  title: string;
  evidence: string;
  recommendation: string;
  affectedMetric: MetricKey;
}

export type Rule = (analysis: DatasetAnalysis) => Insight | null;

/* ===== ANÁLISIS COMPLETO DEL DATASET ===== */

export interface DatasetAnalysis {
  datasetKey: DatasetKey;
  metadata: DatasetMetadata;
  comparisons: Record<MetricKey, WindowComparison>;
  funnel: FunnelAnalysis;
  winRate: {
    recent: number | null;
    previous: number | null;
    changePct: number | null;
  };
}
