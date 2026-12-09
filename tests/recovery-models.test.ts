import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { reviewRetention, type RetentionPolicy } from '../src/storage/recovery/recovery-retention';
import { planRestore, summarizeUndo, type RestoreAssessment } from '../src/storage/recovery/recovery-restore';
import { accountRecoverySpace, type SpaceEvidence } from '../src/storage/recovery/recovery-space';
import { executionAllowlist } from '../src/storage/cleanup/execution-allowlist';

const restore: RestoreAssessment = {
  itemId: 'one', originalPath: 'C:/fixtures/temp.txt', integrity: 'VERIFIED',
  target: { path: 'C:/fixtures/temp.txt', volume: 'AVAILABLE', parent: 'VERIFIED_EXISTING', access: 'VERIFIED', pathSafety: 'VERIFIED', exists: 'NO' },
};
const space: SpaceEvidence = {
  method: 'QUARANTINE_OTHER_VOLUME', logicalBytesAffected: 10_000, quarantinedBytes: 10_000,
  sourceVolumeFreeBefore: 2_000, sourceVolumeFreeAfter: 10_000,
  destinationVolumeFreeBefore: 20_000, destinationVolumeFreeAfter: 12_000, estimatedReclaimableBytes: 8_000,
};

describe('Recovery space accounting', () => {
  it('keeps logical, quarantine, measured and attributed bytes separate', () => {
    expect(accountRecoverySpace(space)).toMatchObject({
      logicalBytesAffected: 10_000, quarantinedBytes: 10_000, estimatedReclaimableBytes: 8_000,
      observedSourceFreeDelta: 8_000, observedDestinationFreeDelta: -8_000, actualReclaimedBytes: 'unknown',
    });
    expect(accountRecoverySpace({ ...space, method: 'QUARANTINE_SAME_VOLUME' }).actualReclaimedBytes).toBe(0);
    expect(accountRecoverySpace({ ...space, method: 'RECYCLE_BIN' }).actualReclaimedBytes).toBe('unknown');
    expect(accountRecoverySpace({ ...space, method: 'SKIP' }).actualReclaimedBytes).toBe(0);
  });

  it('only attributes physical bytes with a separate measurement bounded by observed gain', () => {
    const verifiedSourceReclamation = { basis: 'ISOLATED_VERIFIED_MEASUREMENT', bytes: 7_000 } as const;
    expect(accountRecoverySpace({ ...space, verifiedSourceReclamation }).actualReclaimedBytes).toBe(7_000);
    expect(accountRecoverySpace({ ...space, verifiedSourceReclamation: { ...verifiedSourceReclamation, bytes: 9_000 } }).actualReclaimedBytes).toBe('unknown');
    expect(accountRecoverySpace({ ...space, sourceVolumeFreeAfter: 'unknown', verifiedSourceReclamation }))
      .toMatchObject({ observedSourceFreeDelta: 'unknown', actualReclaimedBytes: 'unknown' });
  });
});

describe('Recovery restore and retention previews', () => {
  it('does not overwrite when restoring to an occupied path', () => {
    const occupied = { ...restore, target: { ...restore.target, exists: 'YES' } } as const;
    expect(planRestore('RESTORE_ORIGINAL', occupied)).toMatchObject({ status: 'CONFLICT', overwrite: false, mode: 'PREVIEW_ONLY' });
    expect(planRestore('SKIP_CONFLICT', occupied)).toMatchObject({ status: 'CONFLICT', overwrite: false });
    expect(planRestore('RESTORE_ORIGINAL', restore)).toMatchObject({ status: 'ELIGIBLE', targetPath: restore.originalPath, overwrite: false });
    for (const mode of ['RESTORE_ALTERNATIVE', 'RENAME_RESTORED'] as const) {
      expect(planRestore(mode, restore).status).toBe('UNAVAILABLE');
      expect(planRestore(mode, { ...restore, target: { ...restore.target, path: 'D:/fixtures/temp-restored.txt' } }))
        .toMatchObject({ status: 'ELIGIBLE', overwrite: false });
    }
  });

  it.each<Partial<RestoreAssessment['target']>>([
    { volume: 'UNAVAILABLE' }, { parent: 'MISSING' }, { access: 'DENIED' }, { pathSafety: 'UNSAFE' }, { exists: 'UNKNOWN' },
  ])('fails closed with restore target evidence %j', (change) => {
    expect(planRestore('RESTORE_ORIGINAL', { ...restore, target: { ...restore.target, ...change } }).status).toBe('UNAVAILABLE');
  });

  it('keeps conflicts and changed content attributable to their respective Undo items', () => {
    const eligible = planRestore('RESTORE_ORIGINAL', restore);
    const conflict = planRestore('SKIP_CONFLICT', { ...restore, itemId: 'two', target: { ...restore.target, exists: 'YES' } });
    const changed = planRestore('RESTORE_ORIGINAL', { ...restore, itemId: 'three', integrity: 'CHANGED' });
    expect(changed).toMatchObject({ status: 'UNAVAILABLE', reason: 'INTEGRITY' });
    expect(summarizeUndo('op-1', [eligible, conflict, changed])).toEqual({
      operationId: 'op-1', eligible: 1, conflicts: 1, unavailable: 1, items: [eligible, conflict, changed],
    });
  });

  const day = 86_400_000;
  it.each<Extract<RetentionPolicy, { days: number }>>([
    { kind: 'PRESET', days: 7 }, { kind: 'PRESET', days: 15 }, { kind: 'PRESET', days: 30 }, { kind: 'CUSTOM', days: 60 },
  ])('marks %j as review-only when expired', (policy) => {
    expect(reviewRetention(policy, 0, policy.days * day - 1)).toEqual({ status: 'ACTIVE', automaticPurge: false });
    expect(reviewRetention(policy, 0, policy.days * day)).toEqual({ status: 'EXPIRED', automaticPurge: false });
  });

  it('supports indefinite retention and treats invalid time or custom duration as unknown', () => {
    expect(reviewRetention({ kind: 'INDEFINITE' }, 0, 100 * day)).toEqual({ status: 'INDEFINITE', automaticPurge: false });
    expect(reviewRetention({ kind: 'CUSTOM', days: 0 }, 0, day)).toEqual({ status: 'UNKNOWN', automaticPurge: false });
    expect(reviewRetention({ kind: 'PRESET', days: 7 }, day, 0)).toEqual({ status: 'UNKNOWN', automaticPurge: false });
  });
});

describe('Recovery architecture boundaries', () => {
  it('preserves the exact Safe Cleanup execution allowlist', () => {
    expect(executionAllowlist).toEqual([
      { ruleId: 'cleanup.known-user-temp', ruleVersion: 1, allowedRisk: 'LOW', removalMethod: 'DELETE', fileOnly: true },
      { ruleId: 'cleanup.known-package-cache', ruleVersion: 1, allowedRisk: 'LOW', removalMethod: 'DELETE', fileOnly: true },
    ]);
  });

  it('has no production caller or operational dependency and stays isolated from Advisor and web', async () => {
    const storage = 'src/storage';
    const recoveryDir = `${storage}/recovery`;
    const recoveryFiles = await readdir(recoveryDir);
    const recoverySources = await Promise.all(recoveryFiles.map((file) => readFile(`${recoveryDir}/${file}`, 'utf8')));
    for (const source of recoverySources) {
      expect(source).not.toMatch(/(?:from\s*['"](?:node:|electron|fs)|\b(?:unlink|writeFile|rename|copyFile|trashItem|fetch|execute)\s*\(|safe-cleanup-executor|advisor\/|ipcMain|child_process)/i);
    }
    const appFiles = await readdir('src', { recursive: true, withFileTypes: true });
    const callers = appFiles.filter((item) => item.isFile() && /\.[cm]?tsx?$/.test(item.name)
      && !item.parentPath.endsWith('recovery'));
    for (const { parentPath, name } of callers) {
      expect(await readFile(`${parentPath}/${name}`, 'utf8')).not.toMatch(/(?:storage\/recovery\/|\.\.\/recovery\/|\.\/recovery\/)/);
    }
  });
});
