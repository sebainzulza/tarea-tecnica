// Validation test for analyzeDataset against expected values in CLAUDE.md.
// Re-implements analysis logic in JS (mirrors src/lib/analysis.ts) and asserts
// the published expected values per dataset.

import { readFileSync } from 'node:fs';

const WINDOW_SIZE = 30;
const ALL_METRICS = [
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

function meanIgnoreNulls(values) {
  const valid = values.filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
  return valid.length === 0 ? null : valid.reduce((a, b) => a + b, 0) / valid.length;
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
function computeWindowStats(days, metric) {
  const values = days.map((d) => d.metrics[metric]);
  return { metric, sum: sumWithNullsAsZero(values), mean: meanIgnoreNulls(values) };
}
function sumMetric(days, metric) {
  return sumWithNullsAsZero(days.map((d) => d.metrics[metric]));
}

function analyze(dataset) {
  const recent = dataset.days.slice(-WINDOW_SIZE);
  const previous = dataset.days.slice(-WINDOW_SIZE * 2, -WINDOW_SIZE);
  const comparisons = {};
  for (const m of ALL_METRICS) {
    const r = computeWindowStats(recent, m);
    const p = computeWindowStats(previous, m);
    comparisons[m] = { recent: r, previous: p, changePct: changePercent(r.mean, p.mean) };
  }

  const funnel = [
    ['traffic', 'leads_created', 'traffic'],
    ['leads_created', 'leads_qualified', 'leads_created'],
    ['leads_qualified', 'deals_created', 'leads_qualified'],
    ['deals_created', 'deals_won', ['deals_won', 'deals_lost']],
  ].map(([from, to, denKey]) => {
    const denSumR = Array.isArray(denKey)
      ? denKey.reduce((a, k) => a + sumMetric(recent, k), 0)
      : sumMetric(recent, denKey);
    const denSumP = Array.isArray(denKey)
      ? denKey.reduce((a, k) => a + sumMetric(previous, k), 0)
      : sumMetric(previous, denKey);
    const numSumR = sumMetric(recent, to);
    const numSumP = sumMetric(previous, to);
    const rate = safeRatio(numSumR, denSumR);
    const ratePrevious = safeRatio(numSumP, denSumP);
    return { from, to, rate, ratePrevious, rateChangePct: changePercent(rate, ratePrevious) };
  });

  const winRateRecent = safeRatio(sumMetric(recent, 'deals_won'), sumMetric(recent, 'deals_won') + sumMetric(recent, 'deals_lost'));
  const winRatePrevious = safeRatio(sumMetric(previous, 'deals_won'), sumMetric(previous, 'deals_won') + sumMetric(previous, 'deals_lost'));

  return {
    comparisons,
    funnel,
    winRate: { recent: winRateRecent, previous: winRatePrevious, changePct: changePercent(winRateRecent, winRatePrevious) },
  };
}

let passed = 0, failed = 0;
function close(actual, expected, tol = 0.5) {
  if (actual === null || expected === null) return actual === expected;
  return Math.abs(actual - expected) <= tol;
}
function assert(name, cond, actual, expected) {
  if (cond) { passed++; console.log(`  ok  ${name}`); }
  else { failed++; console.log(`  FAIL ${name} -> got ${actual}, expected ${expected}`); }
}

const file = JSON.parse(readFileSync(new URL('../src/data/metrics.json', import.meta.url), 'utf8'));

// Expected values from CLAUDE.md "Valores esperados por dataset"
const EXPECTED = {
  A: {
    means: { traffic: [1495.6, 1457.9], stale_deals: [114.3, 160.1], avg_deal_cycle_days: [40.28, 47.70], avg_response_time_min: [32.99, 32.50] },
    changes: { stale_deals: 40.1, avg_deal_cycle_days: 18.4 },
    winRate: { recent: 0.309, previous: 0.264, changePct: 17.1 },
    funnel: { 'deals_won': { rate: 0.3087, prev: 0.2636, chg: 17.1 } },
  },
  B: {
    means: { traffic: [1492.3, 1449.0], stale_deals: [90.0, 88.5] },
    winRate: { recent: 0.269, previous: 0.283, changePct: -5.0 },
  },
  C: {
    means: { traffic: [1492.3, 1454.2], deals_won: [3.2, 5.1] },
    winRate: { recent: 0.403, previous: 0.283, changePct: 42.6 },
  },
  D: {
    means: { traffic: [1492.3, 1454.8], avg_response_time_min: [33.36, 41.25] },
    changes: { avg_response_time_min: 23.7 },
    winRate: { recent: 0.274, previous: 0.283, changePct: -3.0 },
  },
};

for (const key of ['A', 'B', 'C', 'D']) {
  console.log(`\n=== Dataset ${key} ===`);
  const analysis = analyze(file[key]);
  const exp = EXPECTED[key];

  for (const [metric, [prev, recent]] of Object.entries(exp.means || {})) {
    const cmp = analysis.comparisons[metric];
    assert(`[${key}] ${metric} previous mean ~ ${prev}`, close(cmp.previous.mean, prev, 0.5), cmp.previous.mean?.toFixed(2), prev);
    assert(`[${key}] ${metric} recent mean ~ ${recent}`, close(cmp.recent.mean, recent, 0.5), cmp.recent.mean?.toFixed(2), recent);
  }
  for (const [metric, expChg] of Object.entries(exp.changes || {})) {
    const cmp = analysis.comparisons[metric];
    assert(`[${key}] ${metric} changePct ~ ${expChg}%`, close(cmp.changePct, expChg, 0.5), cmp.changePct?.toFixed(2), expChg);
  }
  if (exp.winRate) {
    assert(`[${key}] winRate recent ~ ${(exp.winRate.recent * 100).toFixed(1)}%`, close(analysis.winRate.recent, exp.winRate.recent, 0.005), (analysis.winRate.recent * 100).toFixed(1) + '%', (exp.winRate.recent * 100).toFixed(1) + '%');
    assert(`[${key}] winRate previous ~ ${(exp.winRate.previous * 100).toFixed(1)}%`, close(analysis.winRate.previous, exp.winRate.previous, 0.005), (analysis.winRate.previous * 100).toFixed(1) + '%', (exp.winRate.previous * 100).toFixed(1) + '%');
    assert(`[${key}] winRate changePct ~ ${exp.winRate.changePct}%`, close(analysis.winRate.changePct, exp.winRate.changePct, 0.5), analysis.winRate.changePct?.toFixed(2), exp.winRate.changePct);
  }
}

console.log(`\n${passed} ok, ${failed} fail`);
process.exit(failed === 0 ? 0 : 1);
