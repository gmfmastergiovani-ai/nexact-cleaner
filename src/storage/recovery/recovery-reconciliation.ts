import type { QuarantineState } from './recovery-journal.js';

type Observation = 'VERIFIED' | 'ABSENT' | 'UNVERIFIED';

export interface RestartEvidence {
  readonly journal: 'DURABLE_AND_CONSISTENT' | 'UNAVAILABLE_OR_UNTRUSTED';
  readonly lastState: QuarantineState;
  readonly original: Observation;
  readonly quarantine: Observation;
  readonly restoreTarget: Observation;
  readonly volumesAvailable: boolean;
}

export type RestartReview =
  | 'REVALIDATE_BEFORE_NEW_PLAN'
  | 'KEEP_ORIGINAL_AND_REVIEW_QUARANTINE'
  | 'KEEP_VERIFIED_QUARANTINE_AND_RECONCILE'
  | 'KEEP_BOTH_AND_RECONCILE_RESTORE'
  | 'RECONCILE_PURGE_WITHOUT_REPLAY'
  | 'REVIEW_TERMINAL_RECORD'
  | 'RECOVERY_REQUIRED';

// Returns review guidance only. It neither finalizes records nor retries a mutation.
export function reviewInterruptedRecovery(evidence: RestartEvidence): RestartReview {
  const { lastState, original, quarantine, restoreTarget } = evidence;
  if (evidence.journal !== 'DURABLE_AND_CONSISTENT' || evidence.volumesAvailable !== true) return 'RECOVERY_REQUIRED';
  switch (lastState) {
    case 'PLANNED':
    case 'AUTHORIZED':
    case 'REVALIDATING':
      return original === 'VERIFIED' && quarantine === 'ABSENT' ? 'REVALIDATE_BEFORE_NEW_PLAN' : 'RECOVERY_REQUIRED';
    case 'TRANSFERRING':
    case 'TRANSFERRED':
    case 'VERIFYING':
    case 'VERIFIED':
    case 'SOURCE_REMOVAL_PENDING':
      if (original === 'VERIFIED') return 'KEEP_ORIGINAL_AND_REVIEW_QUARANTINE';
      return original === 'ABSENT' && quarantine === 'VERIFIED' ? 'KEEP_VERIFIED_QUARANTINE_AND_RECONCILE' : 'RECOVERY_REQUIRED';
    case 'QUARANTINED':
      return quarantine === 'VERIFIED' && original === 'ABSENT' ? 'REVIEW_TERMINAL_RECORD' : 'RECOVERY_REQUIRED';
    case 'RESTORING':
      return quarantine === 'VERIFIED'
        ? (restoreTarget === 'VERIFIED' ? 'KEEP_BOTH_AND_RECONCILE_RESTORE' : 'KEEP_VERIFIED_QUARANTINE_AND_RECONCILE')
        : 'RECOVERY_REQUIRED';
    case 'RESTORED':
      return quarantine === 'VERIFIED' && restoreTarget === 'VERIFIED' ? 'REVIEW_TERMINAL_RECORD' : 'RECOVERY_REQUIRED';
    case 'PURGE_PENDING':
      return quarantine === 'UNVERIFIED' ? 'RECOVERY_REQUIRED' : 'RECONCILE_PURGE_WITHOUT_REPLAY';
    case 'PURGED':
      return quarantine === 'ABSENT' ? 'REVIEW_TERMINAL_RECORD' : 'RECOVERY_REQUIRED';
    case 'FAILED':
    case 'CANCELLED':
      return original === 'VERIFIED' && quarantine === 'ABSENT' ? 'REVIEW_TERMINAL_RECORD' : 'RECOVERY_REQUIRED';
    default:
      return 'RECOVERY_REQUIRED';
  }
}
