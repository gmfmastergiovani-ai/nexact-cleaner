import { describe, expect, it } from 'vitest';
import { PreviewOnlyActionExecutor } from '../src/core/analysis-pipeline';
import type { CleanupOperation, Finding, Recommendation } from '../src/shared/contracts';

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
    candidate: { findingId: finding.id, reclaimableBytes: 'unknown', risk: 'UNKNOWN' },
    rationale: 'Insufficient evidence for cleanup.', requiresReview: true,
  };
  const operation: CleanupOperation = {
    id: 'operation-1', recommendationId: recommendation.id, mode: 'PREVIEW_ONLY',
  };

  it('keeps domain stages as separate contracts', () => {
    expect(recommendation.findingId).toBe(finding.id);
    expect(operation.recommendationId).toBe(recommendation.id);
  });

  it('cannot perform a real deletion in NCL-00', () => {
    const result = new PreviewOnlyActionExecutor().execute(operation, recommendation);
    expect(result).toMatchObject({ status: 'NOT_EXECUTED', deletedItems: 0, reclaimedBytes: 0 });
  });
});
