import type { KnownOrUnknown } from '../../shared/contracts.js';
import type { RestoreEligibility } from './recovery-journal.js';

export type RestorePolicy = 'RESTORE_ORIGINAL' | 'RESTORE_ALTERNATIVE' | 'RENAME_RESTORED' | 'SKIP_CONFLICT';

export interface RestoreAssessment {
  readonly itemId: string;
  readonly originalPath: string;
  readonly integrity: 'VERIFIED' | 'CHANGED' | 'UNKNOWN';
  readonly target: {
    readonly path: string;
    readonly volume: 'AVAILABLE' | 'UNAVAILABLE' | 'UNKNOWN';
    readonly parent: 'VERIFIED_EXISTING' | 'MISSING' | 'UNKNOWN';
    readonly access: 'VERIFIED' | 'DENIED' | 'UNKNOWN';
    readonly pathSafety: 'VERIFIED' | 'UNSAFE' | 'UNKNOWN';
    readonly exists: 'YES' | 'NO' | 'UNKNOWN';
  };
}

export type RestoreDecision = {
  readonly mode: 'PREVIEW_ONLY';
  readonly itemId: string;
  readonly overwrite: false;
} & (
  | { readonly status: 'ELIGIBLE'; readonly targetPath: string }
  | { readonly status: 'CONFLICT' | 'UNAVAILABLE'; readonly reason: 'DESTINATION' | 'INTEGRITY' | 'EXISTS' }
);

export function planRestore(policy: RestorePolicy, assessment: RestoreAssessment): RestoreDecision {
  const { itemId, originalPath, integrity, target } = assessment;
  const base = { mode: 'PREVIEW_ONLY', itemId, overwrite: false } as const;
  if (integrity !== 'VERIFIED') return { ...base, status: 'UNAVAILABLE', reason: 'INTEGRITY' };
  const useOriginal = policy === 'RESTORE_ORIGINAL' || policy === 'SKIP_CONFLICT';
  if (!target.path?.trim() || !originalPath?.trim()
    || useOriginal !== (target.path.toLowerCase() === originalPath.toLowerCase())
    || target.volume !== 'AVAILABLE' || target.parent !== 'VERIFIED_EXISTING'
    || target.access !== 'VERIFIED' || target.pathSafety !== 'VERIFIED'
    || (target.exists !== 'YES' && target.exists !== 'NO')) return { ...base, status: 'UNAVAILABLE', reason: 'DESTINATION' };
  if (target.exists === 'YES') return { ...base, status: 'CONFLICT', reason: 'EXISTS' };
  return { ...base, status: 'ELIGIBLE', targetPath: target.path };
}

export interface UndoPreview {
  readonly operationId: string;
  readonly items: readonly RestoreDecision[];
  readonly eligible: number;
  readonly conflicts: number;
  readonly unavailable: number;
}

export function summarizeUndo(operationId: string, items: readonly RestoreDecision[]): UndoPreview {
  return {
    operationId,
    items: [...items],
    eligible: items.filter((item) => item.status === 'ELIGIBLE').length,
    conflicts: items.filter((item) => item.status === 'CONFLICT').length,
    unavailable: items.filter((item) => item.status === 'UNAVAILABLE').length,
  };
}

export interface RecoveryCenterOperation {
  readonly operationId: string;
  readonly quarantinedBytes: KnownOrUnknown;
  readonly actualReclaimedBytes: KnownOrUnknown;
  readonly items: readonly {
    readonly itemId: string;
    readonly recovery: RestoreEligibility;
    readonly payload: 'PRESERVED' | 'UNAVAILABLE' | 'PERMANENTLY_REMOVED' | 'RESTORED' | 'UNKNOWN';
  }[];
}
