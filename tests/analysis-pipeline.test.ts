import { describe, expect, it } from 'vitest';
import { PreviewOnlyActionExecutor } from '../src/core/analysis-pipeline';
import type { ActionOperation, Finding, Recommendation } from '../src/shared/contracts';

describe('Finding → Recommendation → Action boundary', () => {
  const finding: Finding = {
    id: 'finding-1',
    item: {
      id: 'item-1', name: 'cache.bin', path: 'C:\\cache.bin', kind: 'file', logicalBytes: 100,
      occupiedBytes: 'unknown', reclaimableBytes: 'unknown', category: 'CACHE',
    },
    evidence: ['example'],
    createdAt: '2026-09-28T00:00:00.000Z',
  };
  const recommendation: Recommendation = {
    id: 'recommendation-1', findingId: finding.id,
    candidate: {
      findingId: finding.id, potentialBenefitBytes: 'unknown', reclaimableBytes: 'unknown', risk: 'UNKNOWN',
    },
    supportedActions: ['CLEAN', 'MOVE', 'ARCHIVE', 'IGNORE'],
    rationale: 'Insufficient evidence for an operational action.', requiresReview: true,
  };
  const operation: ActionOperation = {
    id: 'operation-1', recommendationId: recommendation.id, kind: 'MOVE', mode: 'PREVIEW_ONLY',
  };

  it('keeps domain stages as separate contracts', () => {
    expect(recommendation.findingId).toBe(finding.id);
    expect(operation.recommendationId).toBe(recommendation.id);
  });

  it('cannot perform a real storage mutation in the foundation', () => {
    const result = new PreviewOnlyActionExecutor().execute(operation, recommendation);
    expect(result).toMatchObject({ status: 'NOT_EXECUTED', affectedItems: 0, reclaimedBytes: 0, movedBytes: 0 });
  });
});
