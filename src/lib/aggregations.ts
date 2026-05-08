import type { Day, MetricKey, WindowStats } from '../types';

export function meanIgnoreNulls(values: (number | null)[]): number | null {
  const valid: number[] = [];
  for (const v of values) {
    if (v !== null && v !== undefined && !Number.isNaN(v)) valid.push(v);
  }
  if (valid.length === 0) return null;
  let sum = 0;
  for (const v of valid) sum += v;
  return sum / valid.length;
}

export function sumWithNullsAsZero(values: (number | null)[]): number {
  let sum = 0;
  for (const v of values) {
    if (v !== null && v !== undefined && !Number.isNaN(v)) sum += v;
  }
  return sum;
}

export function safeRatio(num: number, den: number): number | null {
  if (den === 0) return null;
  return num / den;
}

export function changePercent(
  current: number | null,
  previous: number | null,
): number | null {
  if (current === null || previous === null) return null;
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function computeWindowStats(days: Day[], metric: MetricKey): WindowStats {
  const values: (number | null)[] = days.map((d) => d.metrics[metric]);
  const sum = sumWithNullsAsZero(values);
  const mean = meanIgnoreNulls(values);
  let count = 0;
  let nullCount = 0;
  for (const v of values) {
    if (v === null || v === undefined || Number.isNaN(v)) nullCount += 1;
    else count += 1;
  }
  return { metric, sum, mean, count, nullCount };
}
