import type { KnownOrUnknown } from '../../shared/contracts.js';
import { isNonNegativeBytes, type QuarantineMethod } from './recovery-policy.js';

export interface FileIdentity {
  readonly volumeId: string;
  readonly fileId: string;
}

export interface OriginalMetadata {
  readonly createdAt: string;
  readonly modifiedAt: string;
  readonly attributes: readonly string[];
  readonly securityDescriptorFingerprint: string;
}

export interface RecoveryFingerprint {
  readonly algorithm: 'SHA-256';
  readonly digest: string;
}

export interface TransferEvidence {
  readonly sourceIdentityBefore: FileIdentity;
  readonly sourceIdentityAfterRead: FileIdentity;
  readonly destinationIdentity: FileIdentity;
  readonly sourceLogicalBytes: KnownOrUnknown;
  readonly destinationLogicalBytes: KnownOrUnknown;
  readonly sourceFingerprint?: RecoveryFingerprint;
  readonly destinationFingerprint?: RecoveryFingerprint;
  readonly sourceStableDuringRead: 'VERIFIED' | 'UNKNOWN' | 'CHANGED';
  readonly transferComplete: boolean;
  readonly requiredMetadataPreserved: boolean;
  readonly fileFeaturesVerified: boolean;
  readonly restorable: boolean;
}

export function sameFileIdentity(left: FileIdentity, right: FileIdentity): boolean {
  return !!left.volumeId && !!left.fileId && left.volumeId === right.volumeId && left.fileId === right.fileId;
}

export function matchingFingerprints(a?: RecoveryFingerprint, b?: RecoveryFingerprint): boolean {
  return a?.algorithm === 'SHA-256' && b?.algorithm === 'SHA-256'
    && /^[0-9a-f]{64}$/i.test(a.digest) && a.digest.toLowerCase() === b.digest.toLowerCase();
}

export type VerificationLevel = 'UNVERIFIED' | 'SIZE_ONLY' | 'IDENTITY_AND_METADATA' | 'SHA256_AND_METADATA';

export function verifyTransferEvidence(
  method: QuarantineMethod,
  originalIdentity: FileIdentity,
  destinationVolume: string,
  originalBytes: KnownOrUnknown,
  evidence: TransferEvidence,
  originalFingerprint?: RecoveryFingerprint,
): VerificationLevel {
  if (!isNonNegativeBytes(originalBytes) || originalBytes !== evidence.sourceLogicalBytes
    || originalBytes !== evidence.destinationLogicalBytes) return 'UNVERIFIED';
  if (evidence.transferComplete !== true || evidence.sourceStableDuringRead !== 'VERIFIED'
    || evidence.requiredMetadataPreserved !== true || evidence.fileFeaturesVerified !== true || evidence.restorable !== true
    || !sameFileIdentity(originalIdentity, evidence.sourceIdentityBefore)
    || !sameFileIdentity(originalIdentity, evidence.sourceIdentityAfterRead)
    || !destinationVolume || evidence.destinationIdentity.volumeId !== destinationVolume
    || !evidence.destinationIdentity.fileId) return 'SIZE_ONLY';

  if ((originalFingerprint && !matchingFingerprints(originalFingerprint, evidence.sourceFingerprint))
    || ((evidence.sourceFingerprint || evidence.destinationFingerprint)
      && !matchingFingerprints(evidence.sourceFingerprint, evidence.destinationFingerprint))) return 'SIZE_ONLY';
  if (method === 'QUARANTINE_SAME_VOLUME' && sameFileIdentity(originalIdentity, evidence.destinationIdentity)) {
    return 'IDENTITY_AND_METADATA';
  }
  if (method === 'QUARANTINE_OTHER_VOLUME' && destinationVolume !== originalIdentity.volumeId
    && matchingFingerprints(evidence.sourceFingerprint, evidence.destinationFingerprint)) return 'SHA256_AND_METADATA';
  return 'SIZE_ONLY';
}
