import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { DiskScanner } from '../dist-electron/disk/scanner/disk-scanner.js';
import {
  RECOMMENDATION_RULESET_VERSION,
  buildOptimizationRecommendations,
  createSimulationPlan,
  extractOptimizationFindings,
  recommendationRuleRegistry,
  summarizeOptimization,
} from '../dist-electron/storage/optimization/recommendation-engine.js';

const input = process.argv[2];
if (!input) throw new Error('Usage: npm run probe:recommendations -- <directory>');
const rootPath = path.resolve(input);
const scan = await new DiskScanner().scan(rootPath, { maxDiagnostics: 25, maxNavigationDepth: 3 });
const rootAggregation = {
  path: scan.rootPath,
  analyzedBytes: scan.metrics.logicalBytes,
  criticalPoints: scan.criticalPoints,
  complete: scan.complete,
  analysis: scan.analysis,
};
const initialRss = process.memoryUsage().rss;
const startedAt = performance.now();
const findings = extractOptimizationFindings(scan.analysis, [rootAggregation]);
const recommendations = buildOptimizationRecommendations(findings);
const summary = summarizeOptimization(findings, recommendations);
const selectable = recommendations.filter((item) => item.type !== 'PROTECTED' && item.type !== 'INSUFFICIENT_EVIDENCE');
const plan = createSimulationPlan(findings, recommendations, selectable.map((item) => item.id), rootPath);
const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;
const rssDeltaMiB = Math.round(((process.memoryUsage().rss - initialRss) / 1024 ** 2) * 10) / 10;
const findingById = new Map(findings.map((finding) => [finding.id, finding]));

console.log(JSON.stringify({
  rootPath,
  scan: { status: scan.status, complete: scan.complete, ...scan.metrics },
  engine: {
    rulesetVersion: RECOMMENDATION_RULESET_VERSION,
    rules: recommendationRuleRegistry.length,
    durationMs,
    approximateRssDeltaMiB: rssDeltaMiB,
    findings: findings.length,
    recommendations: recommendations.length,
  },
  summary,
  simulation: {
    id: plan.id,
    mode: plan.mode,
    items: plan.items.length,
    affectedBytes: plan.affectedBytes,
    potentialReclaimableBytes: plan.potentialReclaimableBytes,
    requiresRevalidation: plan.requiresRevalidation,
    warnings: plan.warnings.length,
  },
  recommendations: recommendations.slice(0, 30).map((item) => ({
    path: findingById.get(item.findingId)?.path,
    logicalBytes: item.affectedBytes,
    type: item.type,
    risk: item.risk,
    reclaimableBytes: item.reclaimableBytes,
    rule: `${item.ruleId}@${item.ruleVersion}`,
  })),
}, null, 2));
