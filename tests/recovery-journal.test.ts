import { describe, expect, it } from 'vitest';
import {
  appendJournalTransition, planJournalItem, type JournalEvent, type RecoveryJournalRecord,
} from '../src/storage/recovery/recovery-journal';
import { verifyTransferEvidence, type TransferEvidence } from '../src/storage/recovery/recovery-integrity';
import type { QuarantineMethod } from '../src/storage/recovery/recovery-policy';
import { reviewInterruptedRecovery, type RestartEvidence, type RestartReview } from '../src/storage/recovery/recovery-reconciliation';

const source = { volumeId: 'v1', fileId: 'file-1' };
const destination = { volumeId: 'v2', fileId: 'file-2' };
const fingerprint = { algorithm: 'SHA-256', digest: 'a'.repeat(64) } as const;
const date = '2026-12-09T14:00:00.000Z';
const transfer: TransferEvidence = {
  sourceIdentityBefore: source, sourceIdentityAfterRead: source, destinationIdentity: destination,
  sourceLogicalBytes: 100, destinationLogicalBytes: 100, sourceFingerprint: fingerprint, destinationFingerprint: fingerprint,
  sourceStableDuringRead: 'VERIFIED', transferComplete: true, requiredMetadataPreserved: true,
  fileFeaturesVerified: true, restorable: true,
};

function draft(method: QuarantineMethod = 'QUARANTINE_OTHER_VOLUME') {
  return planJournalItem({
    id: 'item-1', operationId: 'operation-1', method, originalPath: 'C:/fixtures/temp.txt',
    quarantinePath: 'quarantine/item-1', sourceVolume: 'v1',
    destinationVolume: method === 'QUARANTINE_OTHER_VOLUME' ? 'v2' : 'v1',
    originalIdentity: source, logicalBytes: 100, occupiedBytes: 4096, fingerprint,
    originalMetadata: { createdAt: date, modifiedAt: date, attributes: [], securityDescriptorFingerprint: 'descriptor-1' },
    ruleId: 'cleanup.known-user-temp', ruleVersion: 1, createdAt: date, retentionPolicy: { kind: 'PRESET', days: 7 },
  });
}

const preparation: readonly JournalEvent[] = [
  { to: 'AUTHORIZED', specificConfirmation: true },
  { to: 'REVALIDATING' },
  { to: 'TRANSFERRING', sourceIdentity: source, guardsRevalidated: true },
  { to: 'TRANSFERRED' },
  { to: 'VERIFYING' },
];
const removePending: JournalEvent = {
  to: 'SOURCE_REMOVAL_PENDING', durableCopy: true, sourceIdentity: source,
  destinationIdentity: destination, sourceAndDestinationRevalidated: true,
};
const quarantined: JournalEvent = { to: 'QUARANTINED', originalMissing: true, destinationVerified: true };

function advance(record: RecoveryJournalRecord, ...events: JournalEvent[]): RecoveryJournalRecord {
  return events.reduce((current, event) => {
    const next = appendJournalTransition(current, current.revision, date, event);
    if (!next.ok) throw new Error(`Simulation rejected ${event.to}: ${next.reason}`);
    return next.record;
  }, record);
}

describe('Recovery transfer integrity evidence', () => {
  it('requires identity, metadata and feature preservation for same-volume rename', () => {
    expect(verifyTransferEvidence('QUARANTINE_SAME_VOLUME', source, 'v1', 100, { ...transfer, destinationIdentity: source }))
      .toBe('IDENTITY_AND_METADATA');
    expect(verifyTransferEvidence('QUARANTINE_SAME_VOLUME', source, 'v1', 100, {
      ...transfer, destinationIdentity: { ...source, fileId: 'replacement' },
    })).toBe('SIZE_ONLY');
  });

  it.each<Partial<TransferEvidence>>([
    { sourceFingerprint: undefined }, { destinationFingerprint: undefined },
    { destinationFingerprint: { ...fingerprint, digest: 'b'.repeat(64) } },
    { sourceFingerprint: { ...fingerprint, digest: 'a' }, destinationFingerprint: { ...fingerprint, digest: 'a' } },
    { sourceIdentityAfterRead: destination }, { sourceStableDuringRead: 'CHANGED' }, { transferComplete: false },
    { requiredMetadataPreserved: false }, { fileFeaturesVerified: false }, { restorable: false },
  ])('rejects equal-size intervolume evidence with %j', (change) => {
    expect(verifyTransferEvidence('QUARANTINE_OTHER_VOLUME', source, 'v2', 100, { ...transfer, ...change }, fingerprint)).toBe('SIZE_ONLY');
  });

  it('requires SHA-256 from the planned original and the verified copy', () => {
    expect(verifyTransferEvidence('QUARANTINE_OTHER_VOLUME', source, 'v2', 100, transfer, fingerprint)).toBe('SHA256_AND_METADATA');
    expect(verifyTransferEvidence('QUARANTINE_OTHER_VOLUME', source, 'v2', 100, transfer, { ...fingerprint, digest: 'b'.repeat(64) })).toBe('SIZE_ONLY');
    expect(verifyTransferEvidence('QUARANTINE_OTHER_VOLUME', source, 'v2', 100, { ...transfer, destinationLogicalBytes: 99 })).toBe('UNVERIFIED');
  });
});

describe('Recovery state machine and journal', () => {
  it('rejects skipping phases and stale updates and keeps the existing record intact', () => {
    const planned = draft();
    const authorized = advance(planned, preparation[0]);
    expect(appendJournalTransition(authorized, 0, date, preparation[1])).toEqual({ ok: false, reason: 'STALE_REVISION' });
    expect(appendJournalTransition(planned, 0, date, quarantined)).toEqual({ ok: false, reason: 'INVALID_TRANSITION' });
    expect(planned).toMatchObject({ item: { state: 'PLANNED', restoreEligibility: 'UNVERIFIED' }, revision: 0, transitions: [] });
    expect(authorized.transitions[0]).toMatchObject({
      operationId: 'operation-1', itemId: 'item-1', recordedAt: date, revision: 1, from: 'PLANNED', event: preparation[0],
    });
  });

  it('requires verified durable copy, fresh identities and post-checks for intervolume quarantine', () => {
    const checking = advance(draft(), ...preparation);
    expect(appendJournalTransition(checking, checking.revision, date, { to: 'VERIFIED', transfer: { ...transfer, restorable: false } }))
      .toEqual({ ok: false, reason: 'INSUFFICIENT_EVIDENCE' });
    const verified = advance(checking, { to: 'VERIFIED', transfer });
    expect(appendJournalTransition(verified, verified.revision, date, quarantined)).toEqual({ ok: false, reason: 'INSUFFICIENT_EVIDENCE' });
    expect(appendJournalTransition(verified, verified.revision, date, { ...removePending, sourceIdentity: destination }))
      .toEqual({ ok: false, reason: 'INSUFFICIENT_EVIDENCE' });
    expect(appendJournalTransition(verified, verified.revision, date, { ...removePending, destinationIdentity: source }))
      .toEqual({ ok: false, reason: 'INSUFFICIENT_EVIDENCE' });
    expect(appendJournalTransition(verified, verified.revision, date, { ...removePending, durableCopy: false } as unknown as JournalEvent))
      .toEqual({ ok: false, reason: 'INSUFFICIENT_EVIDENCE' });
    const completed = advance(verified, removePending, quarantined);
    expect(completed.item).toMatchObject({ state: 'QUARANTINED', restoreEligibility: 'ELIGIBLE', verificationEvidence: transfer });
    expect(completed.revision).toBe(completed.transitions.length);
  });

  it('models same-volume quarantine without a source removal checkpoint', () => {
    const verified = advance(draft('QUARANTINE_SAME_VOLUME'), ...preparation, {
      to: 'VERIFIED', transfer: { ...transfer, destinationIdentity: source },
    });
    expect(appendJournalTransition(verified, verified.revision, date, removePending)).toEqual({ ok: false, reason: 'INSUFFICIENT_EVIDENCE' });
    expect(advance(verified, quarantined).item.state).toBe('QUARANTINED');
  });

  it('records interruption separately after mutation could have begun', () => {
    expect(advance(draft(), { to: 'CANCELLED', code: 'USER_CANCELLED' }).item.state).toBe('CANCELLED');
    const transferring = advance(draft(), ...preparation.slice(0, 3));
    expect(appendJournalTransition(transferring, transferring.revision, date, { to: 'FAILED', code: 'NO_SPACE' }))
      .toEqual({ ok: false, reason: 'INVALID_TRANSITION' });
    expect(advance(transferring, { to: 'RECOVERY_REQUIRED', code: 'NO_SPACE' }).item.restoreEligibility).toBe('UNAVAILABLE');
  });

  it('verifies the restore target and requires item-specific verified purge', () => {
    const completed = advance(draft(), ...preparation, { to: 'VERIFIED', transfer }, removePending, quarantined);
    const targetPath = 'C:/fixtures/temp.txt';
    const restoring = advance(completed, { to: 'RESTORING', targetPath, noReplace: true, sourceVerified: true });
    const completion = { to: 'RESTORED', targetPath, restoredVerified: true, quarantinePreserved: true } as const;
    expect(appendJournalTransition(restoring, restoring.revision, date, { ...completion, targetPath: 'C:/other.txt' }))
      .toEqual({ ok: false, reason: 'INSUFFICIENT_EVIDENCE' });
    const restored = advance(restoring, completion);
    const purge = {
      to: 'PURGE_PENDING', confirmedItemId: 'item-1', irreversibleWarningAcknowledged: true, identityAndScopeRevalidated: true,
    } as const;
    expect(appendJournalTransition(restored, restored.revision, date, { ...purge, confirmedItemId: 'other' }))
      .toEqual({ ok: false, reason: 'INSUFFICIENT_EVIDENCE' });
    expect(advance(restored, purge, { to: 'PURGED', payloadAbsenceVerified: true }).item.state).toBe('PURGED');
  });
});

describe('Recovery crash reconciliation', () => {
  const evidence: RestartEvidence = {
    journal: 'DURABLE_AND_CONSISTENT', lastState: 'PLANNED', original: 'VERIFIED', quarantine: 'ABSENT',
    restoreTarget: 'ABSENT', volumesAvailable: true,
  };
  const scenarios: [string, Partial<RestartEvidence>, RestartReview][] = [
    ['before transfer', {}, 'REVALIDATE_BEFORE_NEW_PLAN'],
    ['during transfer', { lastState: 'TRANSFERRING', quarantine: 'UNVERIFIED' }, 'KEEP_ORIGINAL_AND_REVIEW_QUARANTINE'],
    ['after transfer', { lastState: 'TRANSFERRED', quarantine: 'UNVERIFIED' }, 'KEEP_ORIGINAL_AND_REVIEW_QUARANTINE'],
    ['during verification', { lastState: 'VERIFYING', quarantine: 'UNVERIFIED' }, 'KEEP_ORIGINAL_AND_REVIEW_QUARANTINE'],
    ['after verification', { lastState: 'VERIFIED', quarantine: 'VERIFIED' }, 'KEEP_ORIGINAL_AND_REVIEW_QUARANTINE'],
    ['before source removal', { lastState: 'SOURCE_REMOVAL_PENDING', quarantine: 'VERIFIED' }, 'KEEP_ORIGINAL_AND_REVIEW_QUARANTINE'],
    ['after source removal', { lastState: 'SOURCE_REMOVAL_PENDING', original: 'ABSENT', quarantine: 'VERIFIED' }, 'KEEP_VERIFIED_QUARANTINE_AND_RECONCILE'],
    ['during journal update', { journal: 'UNAVAILABLE_OR_UNTRUSTED', quarantine: 'VERIFIED' }, 'RECOVERY_REQUIRED'],
    ['during restore', { lastState: 'RESTORING', quarantine: 'VERIFIED', restoreTarget: 'VERIFIED' }, 'KEEP_BOTH_AND_RECONCILE_RESTORE'],
    ['during purge', { lastState: 'PURGE_PENDING', quarantine: 'ABSENT' }, 'RECONCILE_PURGE_WITHOUT_REPLAY'],
    ['when a volume is disconnected', { lastState: 'SOURCE_REMOVAL_PENDING', volumesAvailable: false }, 'RECOVERY_REQUIRED'],
    ['when both copies are uncertain', { lastState: 'TRANSFERRING', original: 'UNVERIFIED', quarantine: 'UNVERIFIED' }, 'RECOVERY_REQUIRED'],
  ];
  it.each(scenarios)('keeps startup read-only %s', (_scenario, change, expected) => {
    expect(reviewInterruptedRecovery({ ...evidence, ...change })).toBe(expected);
  });
});
