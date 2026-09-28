import type {
  ActionOperation,
  ActionResult,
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
 * The foundation deliberately exposes preview-only actions. There is no
 * mutation port or operational implementation for any action kind.
 */
export class PreviewOnlyActionExecutor {
  execute(operation: ActionOperation, recommendation: Recommendation): ActionResult {
    if (operation.recommendationId !== recommendation.id) {
      throw new Error('Operation and recommendation do not match');
    }

    return {
      operationId: operation.id,
      status: 'NOT_EXECUTED',
      affectedItems: 0,
      reclaimedBytes: 0,
      movedBytes: 0,
      reason: 'The foundation supports analysis and review only; operational actions are disabled.',
    };
  }
}
