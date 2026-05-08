// Validates that the 6 rules fire as expected for each dataset.
// Re-implements the rule logic in JS (mirrors src/lib/rules.ts), runs each
// rule against the analysis of A/B/C/D, and asserts the expected diagnosis.

import { readFileSync } from 'node:fs';

// --- analysis (copied from test-analysis.mjs, kept compact) ---
const WINDOW_SIZE = 30;
const ALL_METRICS = [
  'traffic', 'leads_created', 'leads_qualified', 'deals_created', 'deals_won',
  'deals_lost', 'avg_response_time_min', 'avg_deal_cycle_days', 'stale_deals',
  'support_tickets_opened', 'support_avg_resolution_hours',
];
const meanIgnoreNulls = (vs) => { const v = vs.filter((x) => x !== null && x !== undefined && !Number.isNaN(x)); return v.length === 0 ? null : v.reduce((a, b) => a + b, 0) / v.length; };
const sumZ = (vs) => vs.reduce((a, v) => a + (v === null || v === undefined || Number.isNaN(v) ? 0 : v), 0);
const ratio = (n, d) => d === 0 ? null : n / d;
const chg = (c, p) => c === null || p === null || p === 0 ? null : ((c - p) / p) * 100;
const sumM = (days, m) => sumZ(days.map((d) => d.metrics[m]));

function analyze(ds) {
  const recent = ds.days.slice(-WINDOW_SIZE);
  const previous = ds.days.slice(-WINDOW_SIZE * 2, -WINDOW_SIZE);
  const comparisons = {};
  for (const m of ALL_METRICS) {
    const r = { mean: meanIgnoreNulls(recent.map((d) => d.metrics[m])) };
    const p = { mean: meanIgnoreNulls(previous.map((d) => d.metrics[m])) };
    comparisons[m] = { recent: r, previous: p, changePct: chg(r.mean, p.mean) };
  }
  const steps = [
    ['traffic', 'leads_created', 'traffic'],
    ['leads_created', 'leads_qualified', 'leads_created'],
    ['leads_qualified', 'deals_created', 'leads_qualified'],
    ['deals_created', 'deals_won', ['deals_won', 'deals_lost']],
  ].map(([from, to, denK]) => {
    const denR = Array.isArray(denK) ? denK.reduce((a, k) => a + sumM(recent, k), 0) : sumM(recent, denK);
    const denP = Array.isArray(denK) ? denK.reduce((a, k) => a + sumM(previous, k), 0) : sumM(previous, denK);
    const r = ratio(sumM(recent, to), denR);
    const p = ratio(sumM(previous, to), denP);
    return { fromStep: from, toStep: to, rate: r, ratePrevious: p, rateChangePct: chg(r, p) };
  });
  let bn = null;
  for (const s of steps) {
    if (s.rateChangePct === null) continue;
    if (bn === null || s.rateChangePct < (bn.rateChangePct ?? 0)) bn = s;
  }
  const wrR = ratio(sumM(recent, 'deals_won'), sumM(recent, 'deals_won') + sumM(recent, 'deals_lost'));
  const wrP = ratio(sumM(previous, 'deals_won'), sumM(previous, 'deals_won') + sumM(previous, 'deals_lost'));
  return {
    comparisons,
    funnel: { steps, bottleneckStep: bn },
    winRate: { recent: wrR, previous: wrP, changePct: chg(wrR, wrP) },
  };
}

// --- rules (mirrors src/lib/rules.ts) ---
function staleDealsGrowing(a) {
  const s = a.comparisons.stale_deals; const c = a.comparisons.avg_deal_cycle_days;
  if (s.changePct === null || c.changePct === null) return null;
  if (!(s.changePct > 25 && c.changePct > 15)) return null;
  return { id: 'stale-deals-growing', severity: s.changePct > 50 ? 'critical' : 'warning' };
}
function winRateDeteriorating(a) {
  const ch = a.winRate.changePct; if (ch === null) return null;
  if (ch >= -15) return null;
  return { id: 'win-rate-deteriorating', severity: ch < -25 ? 'critical' : 'warning' };
}
function winRateImproving(a) {
  const ch = a.winRate.changePct; const dw = a.comparisons.deals_won.changePct;
  if (ch === null || dw === null) return null;
  if (!(ch > 25 && dw > 0)) return null;
  return { id: 'win-rate-improving', severity: 'good' };
}
function responseTimeDegrading(a) {
  const rt = a.comparisons.avg_response_time_min; if (rt.changePct === null) return null;
  if (rt.changePct <= 10) return null;
  return { id: 'response-time-degrading', severity: rt.changePct > 20 ? 'critical' : 'warning' };
}
function supportSaturation(a) {
  const t = a.comparisons.support_tickets_opened; if (t.changePct === null) return null;
  if (t.changePct <= 50) return null;
  return { id: 'support-saturation', severity: t.changePct > 100 ? 'critical' : 'warning' };
}
function funnelBottleneck(a) {
  const s = a.funnel.bottleneckStep;
  if (!s || s.rateChangePct === null) return null;
  if (s.rateChangePct >= -15) return null;
  return { id: 'funnel-bottleneck', severity: s.rateChangePct < -25 ? 'critical' : 'warning' };
}
const RULES = [staleDealsGrowing, winRateDeteriorating, winRateImproving, responseTimeDegrading, supportSaturation, funnelBottleneck];

const SEV_RANK = { critical: 3, warning: 2, good: 1, neutral: 0 };

const file = JSON.parse(readFileSync(new URL('../src/data/metrics.json', import.meta.url), 'utf8'));

let passed = 0, failed = 0;
function assert(name, cond, detail = '') {
  if (cond) { passed++; console.log(`  ok  ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${detail}`); }
}

const EXPECTED = {
  A: { primaryId: 'stale-deals-growing', primarySeverity: 'warning' },
  B: { primaryId: null, primarySeverity: null }, // no rules fire
  C: { primaryId: 'win-rate-improving', primarySeverity: 'good' },
  D: { primaryId: 'response-time-degrading', primarySeverity: 'critical' },
};

for (const key of ['A', 'B', 'C', 'D']) {
  const a = analyze(file[key]);
  const fired = RULES.map((r) => r(a)).filter(Boolean);
  fired.sort((x, y) => SEV_RANK[y.severity] - SEV_RANK[x.severity]);
  console.log(`\n=== Dataset ${key} ===`);
  console.log('  fired:', fired.map((f) => `${f.id}(${f.severity})`).join(', ') || '(none)');
  const exp = EXPECTED[key];
  if (exp.primaryId === null) {
    assert(`[${key}] no rules fire`, fired.length === 0, `but got: ${fired.map((f) => f.id).join(', ')}`);
  } else {
    assert(`[${key}] primary rule = ${exp.primaryId}`, fired[0]?.id === exp.primaryId, `got ${fired[0]?.id}`);
    assert(`[${key}] primary severity = ${exp.primarySeverity}`, fired[0]?.severity === exp.primarySeverity, `got ${fired[0]?.severity}`);
  }
}

console.log(`\n${passed} ok, ${failed} fail`);
process.exit(failed === 0 ? 0 : 1);
