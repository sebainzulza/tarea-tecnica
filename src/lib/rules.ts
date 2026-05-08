import type { MetricKey, Rule } from '../types';

const STEP_LABELS: Record<MetricKey, string> = {
  traffic: 'tráfico',
  leads_created: 'leads',
  leads_qualified: 'leads calificados',
  deals_created: 'deals',
  deals_won: 'ganados',
  deals_lost: 'perdidos',
  avg_response_time_min: 'tiempo de respuesta',
  avg_deal_cycle_days: 'ciclo de deal',
  stale_deals: 'stale deals',
  support_tickets_opened: 'tickets de soporte',
  support_avg_resolution_hours: 'horas de resolución',
};

function fmtInt(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return Math.round(n).toString();
}

function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const sign = n > 0 ? '+' : '';
  const abs = Math.abs(n);
  if (abs >= 10) return `${sign}${Math.round(n)}%`;
  return `${sign}${n.toFixed(1)}%`;
}

function fmtRatePct(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return '—';
  const pct = rate * 100;
  if (pct >= 10) return `${Math.round(pct)}%`;
  return `${pct.toFixed(1)}%`;
}

// ------------------------------------------------------------------
// Regla 1: stale-deals-growing
// ------------------------------------------------------------------
const staleDealsGrowing: Rule = (analysis) => {
  const stale = analysis.comparisons.stale_deals;
  const cycle = analysis.comparisons.avg_deal_cycle_days;
  if (stale.changePct === null || cycle.changePct === null) return null;
  if (!(stale.changePct > 25 && cycle.changePct > 15)) return null;

  const prevMean = stale.previous.mean ?? 0;
  const recentMean = stale.recent.mean ?? 0;

  if (stale.changePct > 50) {
    return {
      id: 'stale-deals-growing',
      severity: 'critical',
      title: 'Cuello en cierre',
      evidence: `El promedio diario de stale deals subió de ${fmtInt(prevMean)} a ${fmtInt(recentMean)} (${fmtPct(stale.changePct)}) y el deal cycle se alargó ${fmtPct(cycle.changePct)} vs los 30 días anteriores.`,
      recommendation:
        'Revisar deals con más de 60 días abiertos y aplicar criterios de descalificación o reasignación.',
      affectedMetric: 'stale_deals',
    };
  }

  return {
    id: 'stale-deals-growing',
    severity: 'warning',
    title: 'Stale deals creciendo',
    evidence: `El promedio diario de stale deals subió de ${fmtInt(prevMean)} a ${fmtInt(recentMean)} (${fmtPct(stale.changePct)}) vs los 30 días anteriores.`,
    recommendation:
      'Revisar la cartera de deals abiertos y priorizar los más antiguos para acelerar cierre.',
    affectedMetric: 'stale_deals',
  };
};

// ------------------------------------------------------------------
// Regla 2: win-rate-deteriorating
// ------------------------------------------------------------------
const winRateDeteriorating: Rule = (analysis) => {
  const change = analysis.winRate.changePct;
  if (change === null) return null;
  if (change >= -15) return null;

  const recent = analysis.winRate.recent;
  const previous = analysis.winRate.previous;
  const evidence = `El win rate bajó de ${fmtRatePct(previous)} a ${fmtRatePct(recent)} (${fmtPct(change)}) vs los 30 días anteriores.`;

  if (change < -25) {
    return {
      id: 'win-rate-deteriorating',
      severity: 'critical',
      title: 'Tasa de cierre cayendo',
      evidence,
      recommendation:
        'Revisar pipeline de cierre con el equipo y entender qué deals se están perdiendo.',
      affectedMetric: 'deals_won',
    };
  }

  return {
    id: 'win-rate-deteriorating',
    severity: 'warning',
    title: 'Tasa de cierre bajando',
    evidence,
    recommendation:
      'Monitorear el pipeline de cierre y revisar deals en riesgo antes de que se pierdan.',
    affectedMetric: 'deals_won',
  };
};

// ------------------------------------------------------------------
// Regla 3: win-rate-improving
// ------------------------------------------------------------------
const winRateImproving: Rule = (analysis) => {
  const change = analysis.winRate.changePct;
  const dealsWonChange = analysis.comparisons.deals_won.changePct;
  if (change === null || dealsWonChange === null) return null;
  if (!(change > 25 && dealsWonChange > 0)) return null;

  return {
    id: 'win-rate-improving',
    severity: 'good',
    title: 'Ventas mejorando',
    evidence: `El win rate subió de ${fmtRatePct(analysis.winRate.previous)} a ${fmtRatePct(analysis.winRate.recent)} (${fmtPct(change)}) y los deals ganados crecieron vs los 30 días anteriores.`,
    recommendation:
      'Identificar qué cambió en el proceso de cierre para replicarlo y consolidarlo.',
    affectedMetric: 'deals_won',
  };
};

// ------------------------------------------------------------------
// Regla 4: response-time-degrading
// ------------------------------------------------------------------
const responseTimeDegrading: Rule = (analysis) => {
  const rt = analysis.comparisons.avg_response_time_min;
  if (rt.changePct === null) return null;
  if (rt.changePct <= 10) return null;

  const prev = rt.previous.mean;
  const recent = rt.recent.mean;

  if (rt.changePct > 20) {
    return {
      id: 'response-time-degrading',
      severity: 'critical',
      title: 'Tiempo de respuesta degradándose',
      evidence: `El promedio diario de tiempo de respuesta a leads subió de ${fmtInt(prev)} a ${fmtInt(recent)} minutos (${fmtPct(rt.changePct)}) vs los 30 días anteriores.`,
      recommendation:
        'Revisar capacidad y procesos del equipo de SDR. En B2B, respuestas lentas reducen conversión drásticamente.',
      affectedMetric: 'avg_response_time_min',
    };
  }

  return {
    id: 'response-time-degrading',
    severity: 'warning',
    title: 'Respuesta a leads más lenta',
    evidence: `El promedio diario de tiempo de respuesta a leads subió de ${fmtInt(prev)} a ${fmtInt(recent)} minutos (${fmtPct(rt.changePct)}) vs los 30 días anteriores.`,
    recommendation:
      'Monitorear la carga del equipo de SDR para anticipar cuellos antes de que escalen.',
    affectedMetric: 'avg_response_time_min',
  };
};

// ------------------------------------------------------------------
// Regla 5: support-saturation
// ------------------------------------------------------------------
const supportSaturation: Rule = (analysis) => {
  const tickets = analysis.comparisons.support_tickets_opened;
  if (tickets.changePct === null) return null;
  if (tickets.changePct <= 50) return null;

  const prev = tickets.previous.mean;
  const recent = tickets.recent.mean;

  if (tickets.changePct > 100) {
    return {
      id: 'support-saturation',
      severity: 'critical',
      title: 'Soporte saturado',
      evidence: `El promedio diario de tickets pasó de ${fmtInt(prev)} a ${fmtInt(recent)} (${fmtPct(tickets.changePct)}) vs los 30 días anteriores.`,
      recommendation:
        'Investigar la causa raíz del aumento (release reciente, cambio de producto) y reforzar el equipo de soporte.',
      affectedMetric: 'support_tickets_opened',
    };
  }

  return {
    id: 'support-saturation',
    severity: 'warning',
    title: 'Tickets de soporte subiendo',
    evidence: `El promedio diario de tickets pasó de ${fmtInt(prev)} a ${fmtInt(recent)} (${fmtPct(tickets.changePct)}) vs los 30 días anteriores.`,
    recommendation:
      'Revisar si hay un patrón en los tickets recientes para anticipar saturación del equipo.',
    affectedMetric: 'support_tickets_opened',
  };
};

// ------------------------------------------------------------------
// Regla 6: funnel-bottleneck
// ------------------------------------------------------------------
const funnelBottleneck: Rule = (analysis) => {
  const step = analysis.funnel.bottleneckStep;
  if (!step || step.rateChangePct === null) return null;
  if (step.rateChangePct >= -15) return null;

  const fromKey = step.fromStep as MetricKey;
  const toKey = step.toStep as MetricKey;
  const fromLabel = STEP_LABELS[fromKey] ?? fromKey;
  const toLabel = STEP_LABELS[toKey] ?? toKey;

  const ratePrevPct = fmtRatePct(step.ratePrevious);
  const rateRecentPct = fmtRatePct(step.rate);
  const evidence = `La conversión de ${fromLabel} a ${toLabel} cayó de ${ratePrevPct} a ${rateRecentPct} (${fmtPct(step.rateChangePct)}) vs los 30 días anteriores.`;

  if (step.rateChangePct < -25) {
    const isClosingStep = toKey === 'deals_won';
    return {
      id: 'funnel-bottleneck',
      severity: 'critical',
      title: isClosingStep ? 'Cuello en cierre del embudo' : `Cuello en ${toLabel}`,
      evidence,
      recommendation: isClosingStep
        ? 'Foco del equipo de ventas en cerrar los deals abiertos. Revisar objeciones y propuestas que están atascando.'
        : `Investigar qué está bloqueando el paso de ${fromLabel} a ${toLabel} y corregir.`,
      affectedMetric: toKey,
    };
  }

  return {
    id: 'funnel-bottleneck',
    severity: 'warning',
    title: `Conversión de ${fromLabel} bajando`,
    evidence,
    recommendation:
      toKey === 'leads_created'
        ? 'Revisar landing pages, formularios y calidad del tráfico entrante.'
        : `Revisar el paso ${fromLabel} → ${toLabel} con el equipo y detectar fricciones.`,
    affectedMetric: toKey,
  };
};

export const RULES: Rule[] = [
  staleDealsGrowing,
  winRateDeteriorating,
  winRateImproving,
  responseTimeDegrading,
  supportSaturation,
  funnelBottleneck,
];
