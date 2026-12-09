import { describe, expect, it } from 'vitest';
import {
  planRecovery, removalMethods, type RecoveryCandidate, type RecoveryIntent,
} from '../src/storage/recovery/recovery-policy';

const quarantine = {
  volumeId: 'v1', root: 'VERIFIED', access: 'VERIFIED', volumeKind: 'LOCAL_FIXED',
  availableBytes: 400, requiredBytes: 100, sameVolumeRename: 'VERIFIED', contentVerification: 'VERIFIED',
  restoreCapability: 'VERIFIED', journalReadiness: 'VERIFIED',
} as const;
const recycleBin = {
  supportForItem: 'VERIFIED', noPermanentFallback: 'VERIFIED',
  trackedRestoreCapability: 'VERIFIED', journalReadiness: 'VERIFIED',
} as const;
const candidate: RecoveryCandidate = {
  item: { risk: 'LOW', ruleId: 'cleanup.known-user-temp', ruleVersion: 1, findingKind: 'file', complete: true, intendedAction: 'CLEAN' },
  therapy: { status: 'VERIFIED', allowedMethods: ['QUARANTINE_SAME_VOLUME', 'RECYCLE_BIN', 'QUARANTINE_OTHER_VOLUME', 'PERMANENT_DELETE'] },
  source: {
    pathSafety: 'VERIFIED_UNPROTECTED', quarantineMembership: 'OUTSIDE', cloud: 'VERIFIED_UNSYNCED',
    reparseChain: 'CLEAR', access: 'VERIFIED', freshIdentity: 'VERIFIED', fileProfile: 'SUPPORTED_REGULAR_FILE',
    volume: { kind: 'LOCAL_FIXED', id: 'v1' },
  },
  killSwitch: 'OPEN', auditReadiness: 'VERIFIED', quarantine, recycleBin,
};

describe('Recovery removal methods and fail-closed policy', () => {
  it('describes impact, requirements, reversibility and confirmation independently for each method', () => {
    expect(Object.keys(removalMethods)).toEqual([
      'RECYCLE_BIN', 'QUARANTINE_SAME_VOLUME', 'QUARANTINE_OTHER_VOLUME', 'PERMANENT_DELETE', 'SKIP',
    ]);
    for (const descriptor of Object.values(removalMethods)) {
      expect(Object.values(descriptor).every(Boolean)).toBe(true);
    }
    expect(removalMethods.RECYCLE_BIN.reversibility).toBe('CONDITIONAL');
    expect(removalMethods.PERMANENT_DELETE).toMatchObject({ reversibility: 'NONE', confirmation: 'IRREVERSIBLE_SPECIFIC' });
    expect(removalMethods.SKIP.confirmation).toBe('NONE');
  });

  it('prefers reversible methods deterministically and always returns a preview', () => {
    expect(planRecovery(candidate)).toEqual({ method: 'QUARANTINE_SAME_VOLUME', mode: 'PREVIEW_ONLY', reason: 'ELIGIBLE_FOR_PREVIEW' });
    const otherVolume = { ...candidate, quarantine: { ...quarantine, volumeId: 'v2' } };
    expect(planRecovery(otherVolume).method).toBe('RECYCLE_BIN');
    expect(planRecovery({ ...otherVolume, recycleBin: undefined }).method).toBe('QUARANTINE_OTHER_VOLUME');
    expect(planRecovery({ ...candidate, quarantine: undefined, recycleBin: undefined }).method).toBe('SKIP');
    expect(planRecovery(candidate, { method: 'SKIP' }).reason).toBe('USER_SKIP');
  });

  it.each<Partial<RecoveryCandidate['item']>>([
    { risk: 'UNKNOWN' }, { risk: 'HIGH' }, { risk: 'REVIEW' }, { ruleId: 'new.rule' }, { ruleVersion: 2 },
    { findingKind: 'folder' }, { complete: false }, { intendedAction: 'MOVE' },
  ])('keeps unchanged the execution ceiling for %j', (change) => {
    const decision = planRecovery({ ...candidate, item: { ...candidate.item, ...change } });
    expect(decision).toMatchObject({ method: 'SKIP', reason: 'SCOPE_OR_RISK' });
  });

  it('checks Therapy, kill switch and audit evidence independent of the classifier', () => {
    expect(planRecovery({ ...candidate, therapy: { ...candidate.therapy, status: 'UNKNOWN' } }).method).toBe('SKIP');
    expect(planRecovery({ ...candidate, therapy: { status: 'VERIFIED', allowedMethods: ['RECYCLE_BIN'] } }).method).toBe('RECYCLE_BIN');
    expect(planRecovery({ ...candidate, therapy: { status: 'VERIFIED', allowedMethods: [] } }).method).toBe('SKIP');
    expect(planRecovery({ ...candidate, killSwitch: 'CLOSED' }).method).toBe('SKIP');
    expect(planRecovery({ ...candidate, auditReadiness: 'UNKNOWN' }).method).toBe('SKIP');
  });

  it.each<Partial<RecoveryCandidate['source']>>([
    { cloud: 'CLOUD_ONLY' }, { cloud: 'SYNCED' }, { cloud: 'PARTIAL' }, { cloud: 'UNKNOWN' },
    { pathSafety: 'PROTECTED' }, { pathSafety: 'UNKNOWN' }, { quarantineMembership: 'INSIDE' },
    { quarantineMembership: 'UNKNOWN' }, { reparseChain: 'PRESENT' }, { reparseChain: 'UNKNOWN' },
    { access: 'BLOCKED' }, { freshIdentity: 'UNKNOWN' }, { fileProfile: 'UNSUPPORTED' },
    { volume: { kind: 'REMOVABLE', id: 'v1' } }, { volume: { kind: 'NETWORK', id: 'v1' } },
  ])('skips unsafe or uncertain local evidence %j', (change) => {
    expect(planRecovery({ ...candidate, source: { ...candidate.source, ...change } }))
      .toMatchObject({ method: 'SKIP', reason: 'SAFETY_EVIDENCE' });
  });

  it.each<Partial<NonNullable<RecoveryCandidate['quarantine']>>>([
    { root: 'UNKNOWN' }, { access: 'BLOCKED' }, { contentVerification: 'UNKNOWN' },
    { availableBytes: 99 }, { availableBytes: 'unknown' }, { availableBytes: Infinity }, { requiredBytes: 0 },
    { restoreCapability: 'UNKNOWN' }, { journalReadiness: 'UNKNOWN' }, { volumeId: 'v1' },
  ])('blocks explicit intervolume quarantine with %j', (change) => {
    expect(planRecovery({ ...candidate, quarantine: { ...quarantine, volumeId: 'v2', ...change } }, { method: 'QUARANTINE_OTHER_VOLUME' }))
      .toMatchObject({ method: 'SKIP', reason: 'METHOD_UNAVAILABLE' });
  });

  it('skips an explicitly requested method when its safety guarantees are missing', () => {
    expect(planRecovery({ ...candidate, recycleBin: { ...recycleBin, noPermanentFallback: 'UNKNOWN' } }, { method: 'RECYCLE_BIN' }).method).toBe('SKIP');
    expect(planRecovery({ ...candidate, recycleBin: { ...recycleBin, trackedRestoreCapability: 'UNKNOWN' } }, { method: 'RECYCLE_BIN' }).method).toBe('SKIP');
    expect(planRecovery({ ...candidate, quarantine: { ...quarantine, sameVolumeRename: 'UNKNOWN' } }, { method: 'QUARANTINE_SAME_VOLUME' }).method).toBe('SKIP');
    expect(planRecovery({ ...candidate, quarantine: { ...quarantine, journalReadiness: 'BLOCKED' } }, { method: 'QUARANTINE_SAME_VOLUME' }).method).toBe('SKIP');
  });

  it('models permanent deletion only with explicit eligibility and fresh irreversible confirmation', () => {
    const explicit: Extract<RecoveryIntent, { method: 'PERMANENT_DELETE' }> = {
      method: 'PERMANENT_DELETE', justification: 'Solicitação explícita', warningAcknowledged: true,
      specificConfirmation: true, revalidation: 'VERIFIED', explicitEligibility: 'VERIFIED',
    };
    expect(planRecovery(candidate, explicit)).toMatchObject({ method: 'PERMANENT_DELETE', mode: 'PREVIEW_ONLY' });
    const missingRequirements: Partial<typeof explicit>[] = [
      { justification: ' ' }, { warningAcknowledged: false }, { specificConfirmation: false }, { revalidation: 'UNKNOWN' },
      { explicitEligibility: 'BLOCKED' },
    ];
    for (const change of missingRequirements) {
      expect(planRecovery(candidate, { ...explicit, ...change })).toMatchObject({ method: 'SKIP', reason: 'PERMANENT_REQUIREMENTS' });
    }
    const permanentOnly: RecoveryCandidate = { ...candidate, therapy: { status: 'VERIFIED', allowedMethods: ['PERMANENT_DELETE'] } };
    expect(planRecovery(permanentOnly).method).toBe('SKIP');
    expect(planRecovery({ ...candidate, killSwitch: 'CLOSED' }, explicit).method).toBe('SKIP');
  });
});
