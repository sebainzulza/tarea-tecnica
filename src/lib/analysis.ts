import type {
  ConversionStep,
  Dataset,
  DatasetAnalysis,
  DatasetKey,
  FunnelAnalysis,
  MetricKey,
  WindowComparison,
} from '../types';
import {
  changePercent,
  computeWindowStats,
  safeRatio,
  sumWithNullsAsZero,
} from './aggregations';

const WINDOW_SIZE = 30;

const ALL_METRICS: MetricKey[] = [
  'traffic',
  'leads_created',
  'leads_qualified',
  'deals_created',
  'deals_won',
  'deals_lost',
  'avg_response_time_min',
  'avg_deal_cycle_days',
  'stale_deals',
  'support_tickets_opened',
  'support_avg_resolution_hours',
];

function rateOverWindow(
  days: Dataset['days'],
  numerator: MetricKey,
  denominator: MetricKey | { add: MetricKey[] },
): { rate: number | null; numSum: number; denSum: number } {
  const numSum = sumWithNullsAsZero(days.map((d) => d.metrics[numerator]));
  let denSum: number;
  if (typeof denominator === 'string') {
    denSum = sumWithNullsAsZero(days.map((d) => d.metrics[denominator]));
  } else {
    denSum = denominator.add.reduce(
      (acc, key) => acc + sumWithNullsAsZero(days.map((d) => d.metrics[key])),
      0,
    );
  }
  return { rate: safeRatio(numSum, denSum), numSum, denSum };
}

interface FunnelStepDef {
  fromStep: MetricKey;
  toStep: MetricKey;
  denominator: MetricKey | { add: MetricKey[] };
}

const FUNNEL_STEPS: FunnelStepDef[] = [
  { fromStep: 'traffic', toStep: 'leads_created', denominator: 'traffic' },
  { fromStep: 'leads_created', toStep: 'leads_qualified', denominator: 'leads_created' },
  { fromStep: 'leads_qualified', toStep: 'deals_created', denominator: 'leads_qualified' },
  {
    fromStep: 'deals_created',
    toStep: 'deals_won',
    denominator: { add: ['deals_won', 'deals_lost'] },
  },
];

export function analyzeDataset(
  dataset: Dataset,
  datasetKey: DatasetKey = 'A',
): DatasetAnalysis {
  const days = dataset.days;
  const recent = days.slice(-WINDOW_SIZE);
  const previous = days.slice(-WINDOW_SIZE * 2, -WINDOW_SIZE);

  const comparisons: Partial<Record<MetricKey, WindowComparison>> = {};
  for (const metric of ALL_METRICS) {
    const recentStats = computeWindowStats(recent, metric);
    const previousStats = computeWindowStats(previous, metric);
    const changePct = changePercent(recentStats.mean, previousStats.mean);
    const changeAbsolute =
      recentStats.mean !== null && previousStats.mean !== null
        ? recentStats.mean - previousStats.mean
        : null;
    comparisons[metric] = {
      metric,
      recent: recentStats,
      previous: previousStats,
      changePct,
      changeAbsolute,
    };
  }

  const steps: ConversionStep[] = FUNNEL_STEPS.map((step) => {
    const recentRate = rateOverWindow(recent, step.toStep, step.denominator);
    const previousRate = rateOverWindow(previous, step.toStep, step.denominator);
    return {
      fromStep: step.fromStep,
      toStep: step.toStep,
      fromVolume: recentRate.denSum,
      toVolume: recentRate.numSum,
      rate: recentRate.rate,
      ratePrevious: previousRate.rate,
      rateChangePct: changePercent(recentRate.rate, previousRate.rate),
    };
  });

  let bottleneckStep: ConversionStep | null = null;
  for (const step of steps) {
    if (step.rateChangePct === null) continue;
    if (step.rateChangePct >= 0) continue;
    if (bottleneckStep === null || step.rateChangePct < (bottleneckStep.rateChangePct ?? 0)) {
      bottleneckStep = step;
    }
  }

  const recentWinRate = rateOverWindow(recent, 'deals_won', { add: ['deals_won', 'deals_lost'] });
  const previousWinRate = rateOverWindow(previous, 'deals_won', {
    add: ['deals_won', 'deals_lost'],
  });
  const winRateChange = changePercent(recentWinRate.rate, previousWinRate.rate);

  const funnel: FunnelAnalysis = { steps, bottleneckStep };

  return {
    datasetKey,
    metadata: dataset.metadata,
    comparisons: comparisons as Record<MetricKey, WindowComparison>,
    funnel,
    winRate: {
      recent: recentWinRate.rate,
      previous: previousWinRate.rate,
      changePct: winRateChange,
    },
  };
}
