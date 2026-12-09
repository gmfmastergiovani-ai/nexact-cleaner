import type { KnownOrUnknown } from '../../shared/contracts.js';
import { isNonNegativeBytes, type RemovalMethod } from './recovery-policy.js';

export interface SpaceEvidence {
  readonly method: RemovalMethod;
  readonly logicalBytesAffected: KnownOrUnknown;
  readonly quarantinedBytes: KnownOrUnknown;
  readonly sourceVolumeFreeBefore: KnownOrUnknown;
  readonly sourceVolumeFreeAfter: KnownOrUnknown;
  readonly destinationVolumeFreeBefore: KnownOrUnknown;
  readonly destinationVolumeFreeAfter: KnownOrUnknown;
  readonly estimatedReclaimableBytes: KnownOrUnknown;
  readonly verifiedSourceReclamation?: {
    readonly bytes: number;
    readonly basis: 'ISOLATED_VERIFIED_MEASUREMENT';
  };
}

export type RecoverySpace = Omit<SpaceEvidence, 'verifiedSourceReclamation'> & {
  readonly observedSourceFreeDelta: KnownOrUnknown;
  readonly observedDestinationFreeDelta: KnownOrUnknown;
  readonly actualReclaimedBytes: KnownOrUnknown;
};

function observedDelta(before: KnownOrUnknown, after: KnownOrUnknown): KnownOrUnknown {
  return isNonNegativeBytes(before) && isNonNegativeBytes(after) ? after - before : 'unknown';
}

export function accountRecoverySpace(evidence: SpaceEvidence): RecoverySpace {
  const { verifiedSourceReclamation, ...space } = evidence;
  const observedSourceFreeDelta = observedDelta(space.sourceVolumeFreeBefore, space.sourceVolumeFreeAfter);
  const observedDestinationFreeDelta = observedDelta(space.destinationVolumeFreeBefore, space.destinationVolumeFreeAfter);
  let actualReclaimedBytes: KnownOrUnknown = 'unknown';
  if (space.method === 'QUARANTINE_SAME_VOLUME' || space.method === 'SKIP') {
    actualReclaimedBytes = 0;
  } else if ((space.method === 'QUARANTINE_OTHER_VOLUME' || space.method === 'PERMANENT_DELETE')
    && verifiedSourceReclamation?.basis === 'ISOLATED_VERIFIED_MEASUREMENT'
    && isNonNegativeBytes(verifiedSourceReclamation.bytes)
    && observedSourceFreeDelta !== 'unknown' && verifiedSourceReclamation.bytes <= Math.max(0, observedSourceFreeDelta)) {
    actualReclaimedBytes = verifiedSourceReclamation.bytes;
  }
  return { ...space, observedSourceFreeDelta, observedDestinationFreeDelta, actualReclaimedBytes };
}
