import type { ConsumptionPoint } from '../shared/contracts.js';

export function findCriticalPoints(
  points: readonly ConsumptionPoint[],
  limit = 10,
): ConsumptionPoint[] {
  return [...points]
    .sort((left, right) => right.logicalBytes - left.logicalBytes || left.name.localeCompare(right.name))
    .slice(0, Math.max(0, limit));
}
