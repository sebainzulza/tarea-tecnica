// Smoke test for aggregations — pure JS port to avoid TS toolchain.
// Run with: node scripts/test-aggregations.mjs

import { readFileSync } from 'node:fs';

function meanIgnoreNulls(values) {
  const valid = values.filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function sumWithNullsAsZero(values) {
  return values.reduce((a, v) => a + (v === null || v === undefined || Number.isNaN(v) ? 0 : v), 0);
}

function safeRatio(num, den) {
  return den === 0 ? null : num / den;
}

function changePercent(current, previous) {
  if (current === null || previous === null) return null;
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

function eq(a, b, tol = 1e-9) {
  if (a === null || b === null) return a === b;
  return Math.abs(a - b) <= tol;
}

let passed = 0;
let failed = 0;
function assert(name, cond, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`  ok  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${name} ${detail}`);
  }
}

// ---- meanIgnoreNulls
assert('mean: ignora nulls', eq(meanIgnoreNulls([1, null, 3]), 2));
assert('mean: todos null -> null', meanIgnoreNulls([null, null]) === null);
assert('mean: vacío -> null', meanIgnoreNulls([]) === null);
assert('mean: numbers', eq(meanIgnoreNulls([2, 4, 6]), 4));

// ---- sumWithNullsAsZero
assert('sum: null como 0', sumWithNullsAsZero([1, null, 2]) === 3);
assert('sum: vacío = 0', sumWithNullsAsZero([]) === 0);
assert('sum: todos null = 0', sumWithNullsAsZero([null, null]) === 0);

// ---- safeRatio
assert('ratio: den=0 -> null', safeRatio(5, 0) === null);
assert('ratio: normal', eq(safeRatio(10, 4), 2.5));

// ---- changePercent
assert('changePct: null current', changePercent(null, 10) === null);
assert('changePct: null previous', changePercent(5, null) === null);
assert('changePct: previous=0', changePercent(5, 0) === null);
assert('changePct: +50%', eq(changePercent(15, 10), 50));
assert('changePct: -25%', eq(changePercent(75, 100), -25));

// ---- computeWindowStats: usar últimos 30 días del dataset A
const file = JSON.parse(readFileSync(new URL('../src/data/metrics.json', import.meta.url), 'utf8'));
const A = file.A;
const last30 = A.days.slice(-30);

function computeWindowStats(days, metric) {
  const values = days.map((d) => d.metrics[metric]);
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

const traffic = computeWindowStats(last30, 'traffic');
console.log('\n[A] últimos 30d traffic:', traffic);
assert('A traffic mean ~ 1457.9', eq(traffic.mean, 1457.9, 1));
assert('A traffic count + nullCount = 30', traffic.count + traffic.nullCount === 30);

const stale = computeWindowStats(last30, 'stale_deals');
console.log('[A] últimos 30d stale_deals:', stale);
assert('A stale_deals mean ~ 160.1', eq(stale.mean, 160.1, 1));

console.log(`\n${passed} ok, ${failed} fail`);
process.exit(failed === 0 ? 0 : 1);
