import type { KnownOrUnknown } from '../../shared/contracts.js';
import {
  sameFileIdentity, verifyTransferEvidence,
  type FileIdentity, type OriginalMetadata, type RecoveryFingerprint, type TransferEvidence,
} from './recovery-integrity.js';
import type { QuarantineMethod } from './recovery-policy.js';
import type { RetentionPolicy } from './recovery-retention.js';

export type QuarantineState =
  | 'PLANNED' | 'AUTHORIZED' | 'REVALIDATING' | 'TRANSFERRING' | 'TRANSFERRED' | 'VERIFYING' | 'VERIFIED'
  | 'SOURCE_REMOVAL_PENDING' | 'QUARANTINED' | 'RESTORING' | 'RESTORED' | 'PURGE_PENDING' | 'PURGED'
  | 'FAILED' | 'CANCELLED' | 'RECOVERY_REQUIRED';

export type RestoreEligibility = 'UNVERIFIED' | 'ELIGIBLE' | 'CONFLICT' | 'UNAVAILABLE';

export interface QuarantineItem {
  readonly id: string;
  readonly operationId: string;
  readonly method: QuarantineMethod;
  readonly originalPath: string;
  readonly quarantinePath: string;
  readonly sourceVolume: string;
  readonly destinationVolume: string;
  readonly originalIdentity: FileIdentity;
  readonly logicalBytes: KnownOrUnknown;
  readonly occupiedBytes: KnownOrUnknown;
  readonly fingerprint?: RecoveryFingerprint;
  readonly originalMetadata: OriginalMetadata;
  readonly ruleId: string;
  readonly ruleVersion: number;
  readonly createdAt: string;
  readonly retentionPolicy: RetentionPolicy;
  readonly state: QuarantineState;
  readonly verificationEvidence?: TransferEvidence;
  readonly restoreEligibility: RestoreEligibility;
}

export type JournalEvent =
  | { readonly to: 'AUTHORIZED'; readonly specificConfirmation: true }
  | { readonly to: 'REVALIDATING' | 'TRANSFERRED' | 'VERIFYING' }
  | { readonly to: 'TRANSFERRING'; readonly sourceIdentity: FileIdentity; readonly guardsRevalidated: true }
  | { readonly to: 'VERIFIED'; readonly transfer: TransferEvidence }
  | {
    readonly to: 'SOURCE_REMOVAL_PENDING';
    readonly durableCopy: true;
    readonly sourceIdentity: FileIdentity;
    readonly destinationIdentity: FileIdentity;
    readonly sourceAndDestinationRevalidated: true;
  }
  | { readonly to: 'QUARANTINED'; readonly originalMissing: true; readonly destinationVerified: true }
  | { readonly to: 'RESTORING'; readonly targetPath: string; readonly noReplace: true; readonly sourceVerified: true }
  | { readonly to: 'RESTORED'; readonly targetPath: string; readonly restoredVerified: true; readonly quarantinePreserved: true }
  | {
    readonly to: 'PURGE_PENDING';
    readonly confirmedItemId: string;
    readonly irreversibleWarningAcknowledged: true;
    readonly identityAndScopeRevalidated: true;
  }
  | { readonly to: 'PURGED'; readonly payloadAbsenceVerified: true }
  | { readonly to: 'FAILED' | 'CANCELLED' | 'RECOVERY_REQUIRED'; readonly code: JournalIssue };

export type JournalIssue =
  | 'INTERRUPTED' | 'USER_CANCELLED' | 'ACCESS' | 'VOLUME_UNAVAILABLE' | 'NO_SPACE'
  | 'INTEGRITY' | 'PERSISTENCE' | 'CONFLICT' | 'EVIDENCE_MISMATCH';

export interface JournalTransition {
  readonly operationId: string;
  readonly itemId: string;
  readonly revision: number;
  readonly recordedAt: string;
  readonly from: QuarantineState;
  readonly event: JournalEvent;
}

export interface RecoveryJournalRecord {
  readonly item: QuarantineItem;
  readonly revision: number;
  readonly transitions: readonly JournalTransition[];
}

type DraftItem = Omit<QuarantineItem, 'verificationEvidence' | 'restoreEligibility' | 'state'>;

export function planJournalItem(item: DraftItem): RecoveryJournalRecord {
  return { item: { ...structuredClone(item), state: 'PLANNED', restoreEligibility: 'UNVERIFIED' }, revision: 0, transitions: [] };
}

const beforeMutation: readonly QuarantineState[] = ['PLANNED', 'AUTHORIZED', 'REVALIDATING'];
const predecessors: Record<JournalEvent['to'], readonly QuarantineState[]> = {
  AUTHORIZED: ['PLANNED'],
  REVALIDATING: ['AUTHORIZED'],
  TRANSFERRING: ['REVALIDATING'],
  TRANSFERRED: ['TRANSFERRING'],
  VERIFYING: ['TRANSFERRED'],
  VERIFIED: ['VERIFYING'],
  SOURCE_REMOVAL_PENDING: ['VERIFIED'],
  QUARANTINED: ['VERIFIED', 'SOURCE_REMOVAL_PENDING'],
  RESTORING: ['QUARANTINED'],
  RESTORED: ['RESTORING'],
  PURGE_PENDING: ['QUARANTINED', 'RESTORED'],
  PURGED: ['PURGE_PENDING'],
  FAILED: beforeMutation,
  CANCELLED: beforeMutation,
  RECOVERY_REQUIRED: [
    'TRANSFERRING', 'TRANSFERRED', 'VERIFYING', 'VERIFIED', 'SOURCE_REMOVAL_PENDING',
    'QUARANTINED', 'RESTORING', 'RESTORED', 'PURGE_PENDING',
  ],
};

function meetsEvidence(record: RecoveryJournalRecord, event: JournalEvent): boolean {
  const { item } = record;
  switch (event.to) {
    case 'AUTHORIZED': return event.specificConfirmation === true;
    case 'TRANSFERRING': return event.guardsRevalidated === true && sameFileIdentity(item.originalIdentity, event.sourceIdentity)
      && item.sourceVolume === item.originalIdentity.volumeId
      && (item.method === 'QUARANTINE_SAME_VOLUME' ? item.sourceVolume === item.destinationVolume : item.sourceVolume !== item.destinationVolume);
    case 'VERIFIED': {
      const level = verifyTransferEvidence(
        item.method, item.originalIdentity, item.destinationVolume, item.logicalBytes, event.transfer, item.fingerprint,
      );
      return level === 'IDENTITY_AND_METADATA' || level === 'SHA256_AND_METADATA';
    }
    case 'SOURCE_REMOVAL_PENDING': return item.method === 'QUARANTINE_OTHER_VOLUME'
      && event.durableCopy === true && event.sourceAndDestinationRevalidated === true
      && sameFileIdentity(item.originalIdentity, event.sourceIdentity)
      && !!item.verificationEvidence && sameFileIdentity(item.verificationEvidence.destinationIdentity, event.destinationIdentity);
    case 'QUARANTINED': return event.originalMissing === true && event.destinationVerified === true
      && item.state === (item.method === 'QUARANTINE_OTHER_VOLUME' ? 'SOURCE_REMOVAL_PENDING' : 'VERIFIED');
    case 'RESTORING': return !!event.targetPath?.trim() && event.noReplace === true && event.sourceVerified === true;
    case 'RESTORED': {
      const intent = record.transitions.at(-1)?.event;
      return intent?.to === 'RESTORING' && intent.targetPath === event.targetPath
        && event.restoredVerified === true && event.quarantinePreserved === true;
    }
    case 'PURGE_PENDING': return !!item.id && event.confirmedItemId === item.id
      && event.irreversibleWarningAcknowledged === true && event.identityAndScopeRevalidated === true;
    case 'PURGED': return event.payloadAbsenceVerified === true;
    default: return true;
  }
}

export type JournalAppendResult =
  | { readonly ok: true; readonly record: RecoveryJournalRecord }
  | { readonly ok: false; readonly reason: 'STALE_REVISION' | 'INVALID_TRANSITION' | 'INSUFFICIENT_EVIDENCE' };

// Simulates the revision and evidence checks of a future atomic journal transaction.
export function appendJournalTransition(
  record: RecoveryJournalRecord, expectedRevision: number, recordedAt: string, event: JournalEvent,
): JournalAppendResult {
  if (record.revision !== expectedRevision) return { ok: false, reason: 'STALE_REVISION' };
  if (!predecessors[event.to]?.includes(record.item.state)) return { ok: false, reason: 'INVALID_TRANSITION' };
  if (!meetsEvidence(record, event)) return { ok: false, reason: 'INSUFFICIENT_EVIDENCE' };
  const savedEvent = structuredClone(event);
  const revision = record.revision + 1;
  const restoreEligibility = savedEvent.to === 'QUARANTINED' || savedEvent.to === 'RESTORED' ? 'ELIGIBLE'
    : savedEvent.to === 'PURGED' || savedEvent.to === 'RECOVERY_REQUIRED' ? 'UNAVAILABLE' : 'UNVERIFIED';
  const item: QuarantineItem = {
    ...record.item,
    state: savedEvent.to,
    verificationEvidence: savedEvent.to === 'VERIFIED' ? savedEvent.transfer : record.item.verificationEvidence,
    restoreEligibility,
  };
  const transition = { operationId: item.operationId, itemId: item.id, revision, recordedAt, from: record.item.state, event: savedEvent };
  return { ok: true, record: { item, revision, transitions: [...record.transitions, transition] } };
}
