import type { CleanupRemovalMethod } from '../../shared/contracts.js';

export interface ExecutionAllowlistRule {
  ruleId: string;
  ruleVersion: number;
  allowedRisk: 'LOW';
  removalMethod: Extract<CleanupRemovalMethod, 'DELETE'>;
  fileOnly: true;
}

export const executionAllowlist: readonly ExecutionAllowlistRule[] = Object.freeze([
  Object.freeze({ ruleId: 'cleanup.known-user-temp', ruleVersion: 1, allowedRisk: 'LOW', removalMethod: 'DELETE', fileOnly: true } as const),
  Object.freeze({ ruleId: 'cleanup.known-package-cache', ruleVersion: 1, allowedRisk: 'LOW', removalMethod: 'DELETE', fileOnly: true } as const),
]);
