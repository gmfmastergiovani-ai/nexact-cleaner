import { describe, expect, it } from 'vitest';
import type { DirectoryAggregation, OptimizationFinding, StorageCategory } from '../src/shared/contracts';
import {
  RECOMMENDATION_RULESET_VERSION,
  buildOptimizationRecommendations,
  createSimulationPlan,
  extractOptimizationFindings,
  recommendationRuleRegistry,
  recommendOptimization,
  summarizeOptimization,
} from '../src/storage/optimization/recommendation-engine';

const finding = (path: string, category: StorageCategory = 'OTHER', overrides: Partial<OptimizationFinding> = {}): OptimizationFinding => ({
  id: `finding-${path}`, path, name: path.split(/[\\/]/).at(-1) ?? path, kind: 'folder', logicalBytes: 1_000,
  category, context: null, modifiedAt: null, classificationEvidence: 'DIRECTORY_AGGREGATION', confidence: 'MEDIUM',
  complete: true, itemCount: 1, ...overrides,
});

describe('Optimization Recommendation Engine', () => {
  it('publishes an auditable versioned registry with a deterministic fallback', () => {
    expect(RECOMMENDATION_RULESET_VERSION).toMatch(/^\d{4}\.\d{2}\.\d+$/);
    expect(recommendationRuleRegistry.every((rule) => rule.id && rule.version >= 1 && rule.description && rule.protectionConstraints.length > 0)).toBe(true);
    expect(recommendationRuleRegistry.at(-1)?.id).toBe('review.insufficient-evidence');
  });

  it.each([
    'C:\\Users\\Ana\\AppData\\Local\\Temp',
    'C:\\Users\\Ana\\Temp',
  ])('estimates only explicit user temporary path %s', (path) => {
    expect(recommendOptimization(finding(path, 'TEMPORARY'))).toMatchObject({
      type: 'CLEAN_CANDIDATE', risk: 'LOW', reclaimableBytes: 1_000, reclaimability: 'ESTIMATED', suggestedAction: 'CLEAN',
    });
  });

  it.each([
    'C:\\Work\\.npm-cache',
    'C:\\Users\\Ana\\.npm',
    'C:\\Work\\.pnpm-store',
    'C:\\Work\\.yarn\\cache',
    'C:\\Work\\.next\\cache',
    'C:\\Work\\node_modules\\.cache',
  ])('recognizes contextual tool cache %s', (path) => {
    expect(recommendOptimization(finding(path, 'CACHE'))).toMatchObject({ type: 'CLEAN_CANDIDATE', risk: 'LOW', reclaimableBytes: 1_000 });
  });

  it.each(['C:\\Work\\cache', 'C:\\Photos\\cache', 'C:\\Work\\.cache'])('does not equate an ambiguous cache name with safe cleanup: %s', (path) => {
    expect(recommendOptimization(finding(path, 'CACHE'))).toMatchObject({ type: 'INSUFFICIENT_EVIDENCE', risk: 'UNKNOWN', reclaimableBytes: 'unknown' });
  });

  it('marks node_modules as recreatable but review-required', () => {
    expect(recommendOptimization(finding('C:\\Work\\node_modules', 'DEVELOPMENT'))).toMatchObject({
      type: 'RECREATABLE_CANDIDATE', risk: 'REVIEW', reclaimableBytes: 1_000, futureReversibility: 'RECREATABLE',
    });
  });

  it.each(['dist', 'build', 'bin', 'obj', 'target'])('never assumes generic %s output is disposable', (segment) => {
    expect(recommendOptimization(finding(`C:\\Work\\${segment}`, 'DEVELOPMENT'))).toMatchObject({
      type: 'INSUFFICIENT_EVIDENCE', risk: 'UNKNOWN', reclaimableBytes: 'unknown',
    });
  });

  it('keeps Downloads review-only and not reclaimable', () => {
    expect(recommendOptimization(finding('C:\\Users\\Ana\\Downloads\\old.zip', 'ARCHIVES', { kind: 'file' }))).toMatchObject({
      type: 'REVIEW', risk: 'REVIEW', reclaimableBytes: 'unknown', suggestedAction: 'REORGANIZE',
    });
  });

  it('keeps an executable in Downloads review-only and not reclaimable', () => {
    expect(recommendOptimization(finding('C:\\Users\\Ana\\Downloads\\setup.exe', 'EXECUTABLES', { kind: 'file' }))).toMatchObject({
      type: 'REVIEW', reclaimableBytes: 'unknown', suggestedAction: 'REORGANIZE',
    });
  });

  it.each([
    'C:\\Users\\Ana\\OneDrive\\.npm-cache\\item.cache',
    'C:\\Users\\Ana\\OneDrive - Empresa\\Temp\\item.tmp',
    'C:\\Users\\Ana\\Dropbox (Empresa)\\.npm-cache\\item.cache',
    'C:\\Users\\Ana\\Google Drive\\Temp\\item.tmp',
  ])('protects synchronized content before cleanup rules: %s', (path) => {
    expect(recommendOptimization(finding(path, 'CACHE'))).toMatchObject({
      type: 'PROTECTED', risk: 'HIGH', reclaimableBytes: 'unknown', suggestedAction: 'PROTECT',
      ruleId: 'protect.synced-path',
    });
  });

  it.each<[string, StorageCategory]>([
    ['backup.zip', 'ARCHIVES'], ['installer.exe', 'EXECUTABLES'], ['disk.vhdx', 'DISK_IMAGES'],
    ['drawing.dwg', 'OTHER'], ['records.db', 'DATABASES'], ['contract.pdf', 'DOCUMENTS'],
  ])('does not infer reclaimability from %s', (name, category) => {
    const recommendation = recommendOptimization(finding(`D:\\Vault\\${name}`, category, { kind: 'file', logicalBytes: 10_000_000_000, modifiedAt: '2001-01-01T00:00:00.000Z' }));
    expect(recommendation.reclaimableBytes).toBe('unknown');
    expect(recommendation.type).not.toBe('CLEAN_CANDIDATE');
  });

  it('does not infer reclaimability from size or age alone', () => {
    const recommendation = recommendOptimization(finding('D:\\misc\\huge.unknown', 'OTHER', {
      kind: 'file', logicalBytes: 50_000_000_000, modifiedAt: '2001-01-01T00:00:00.000Z',
    }));
    expect(recommendation).toMatchObject({ type: 'OPTIMIZATION_CANDIDATE', risk: 'REVIEW', reclaimableBytes: 'unknown', suggestedAction: 'MOVE' });
  });

  it.each(['C:\\Windows\\Temp', 'C:\\Program Files\\Vendor\\cache', 'C:\\ProgramData\\Vendor', 'C:\\Boot', 'C:\\Recovery'])('protects system location %s before cache/temp rules', (path) => {
    expect(recommendOptimization(finding(path, 'CACHE'))).toMatchObject({ type: 'PROTECTED', risk: 'HIGH', reclaimableBytes: 'unknown' });
  });

  it('keeps the Recycle Bin information-only', () => {
    expect(recommendOptimization(finding('C:\\$Recycle.Bin', 'OTHER'))).toMatchObject({ type: 'PROTECTED', suggestedAction: 'PROTECT' });
  });

  it('downgrades estimated reclaimability when scan evidence is partial', () => {
    expect(recommendOptimization(finding('C:\\Work\\.npm-cache', 'CACHE', { complete: false }))).toMatchObject({ reclaimableBytes: 'unknown', reclaimability: 'UNKNOWN' });
  });

  it('extracts and deduplicates findings from existing analysis and aggregations without scanning', () => {
    const aggregations: DirectoryAggregation[] = [{
      path: 'C:\\Work', analyzedBytes: 100, complete: true,
      criticalPoints: [{ name: 'node_modules', path: 'C:\\Work\\node_modules', kind: 'folder', logicalBytes: 100, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 100, files: 2, folders: 1, complete: true }],
    }];
    const findings = extractOptimizationFindings(undefined, aggregations);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ category: 'DEVELOPMENT', itemCount: 3, classificationEvidence: 'DIRECTORY_AGGREGATION' });
  });

  it('produces one recommendation with evidence, reason, consequence and version per finding', () => {
    const findings = [finding('C:\\Work\\node_modules', 'DEVELOPMENT')];
    const recommendations = buildOptimizationRecommendations(findings);
    expect(recommendations[0].evidence.length).toBeGreaterThan(0);
    expect(recommendations[0].reason).toBeTruthy();
    expect(recommendations[0].consequence).toBeTruthy();
    expect(recommendations[0].ruleVersion).toBeGreaterThan(0);
  });

  it('prevents double counting when a selected folder contains a selected file', () => {
    const findings = [
      finding('C:\\Work\\node_modules', 'DEVELOPMENT', { logicalBytes: 1_000 }),
      finding('C:\\Work\\node_modules\\large.js', 'DEVELOPMENT', { kind: 'file', logicalBytes: 700 }),
    ];
    const recommendations = buildOptimizationRecommendations(findings);
    const summary = summarizeOptimization(findings, recommendations);
    expect(summary.recreatableBytes).toBe(1_000);
    expect(summary.reviewBytes).toBe(0);
    expect(summary.lowRiskBytes).toBe(0);
    expect(summary.organizationBytes).toBe(0);
    expect(summary.protectedBytes).toBe(0);
  });

  it('builds a deterministic preview-only simulation with stale-data evidence', () => {
    const findings = [finding('C:\\Work\\node_modules', 'DEVELOPMENT', { modifiedAt: '2026-09-28T12:00:00.000Z' })];
    const recommendations = buildOptimizationRecommendations(findings);
    const first = createSimulationPlan(findings, recommendations, [recommendations[0].id], 'C:\\Work');
    const second = createSimulationPlan(findings, recommendations, [recommendations[0].id], 'C:\\Work');
    expect(first).toEqual(second);
    expect(first).toMatchObject({ mode: 'PREVIEW_ONLY', requiresRevalidation: true, affectedBytes: 1_000, potentialReclaimableBytes: 1_000 });
    expect(first.items[0].identityEvidence).toContain('2026-09-28T12:00:00.000Z');
    expect(first.warnings.join(' ')).toMatch(/revisão|Revalidar/);
  });

  it('excludes protected and insufficient-evidence items from simulation', () => {
    const findings = [finding('C:\\Windows', 'OTHER'), finding('C:\\Work\\dist', 'DEVELOPMENT')];
    const recommendations = buildOptimizationRecommendations(findings);
    const plan = createSimulationPlan(findings, recommendations, recommendations.map((item) => item.id), 'C:\\');
    expect(plan.items).toHaveLength(0);
    expect(plan.protectedItems).toContain('C:\\Windows');
    expect(plan.skippedItems).toContain('C:\\Work\\dist');
  });
});
