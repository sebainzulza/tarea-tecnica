import type { DatasetAnalysis, Insight, Severity } from '../types';
import { RULES } from './rules';

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 3,
  warning: 2,
  good: 1,
  neutral: 0,
};

export function generateInsights(analysis: DatasetAnalysis): Insight[] {
  const insights: Insight[] = [];
  for (const rule of RULES) {
    const result = rule(analysis);
    if (result !== null) insights.push(result);
  }
  insights.sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
  return insights;
}
