import type {
  CleanupOperation,
  CleanupResult,
  Finding,
  Recommendation,
} from '../shared/contracts.js';

export interface FindingSource {
  find(): AsyncIterable<Finding>;
}

export interface RecommendationPolicy {
  recommend(finding: Finding): Recommendation | null;
}

/**
 * NCL-00 deliberately exposes preview-only actions. There is no delete port,
 * filesystem mutation dependency, or permanent-clean implementation.
 */
export class PreviewOnlyActionExecutor {
  execute(operation: CleanupOperation, recommendation: Recommendation): CleanupResult {
    if (operation.recommendationId !== recommendation.id) {
      throw new Error('Operation and recommendation do not match');
    }

    return {
      operationId: operation.id,
      status: 'NOT_EXECUTED',
      deletedItems: 0,
      reclaimedBytes: 0,
      reason: 'NCL-00 supports analysis and review only; destructive cleanup is disabled.',
    };
  }
}
