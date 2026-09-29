import { afterEach, describe, expect, it, vi } from 'vitest';
import { access, appendFile, lstat, mkdir, mkdtemp, readFile, realpath, rm, statfs, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { CleanupExecutionPlan, OptimizationFinding, SimulationPlan, SimulationPlanItem } from '../src/shared/contracts';
import { createSimulationPlan, recommendOptimization } from '../src/storage/optimization/recommendation-engine';
import { createImmutableExecutionPlan, executionAllowlist, SafeCleanupExecutor } from '../src/storage/cleanup/safe-cleanup-executor';
import type { CleanupFileSystem, SafeCleanupOptions } from '../src/storage/cleanup/safe-cleanup-executor';

const disposableRoots: string[] = [];
afterEach(async () => {
  await Promise.all(disposableRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function disposableDirectory(prefix = 'ncl-04b-') {
  const root = await mkdtemp(path.join(os.tmpdir(), prefix));
  disposableRoots.push(root);
  return root;
}

async function createKnownTempPlan(names: readonly string[] = ['authorized.tmp']) {
  const root = await disposableDirectory();
  const findings: OptimizationFinding[] = [];
  for (const [index, name] of names.entries()) {
    const filePath = path.join(root, name);
    await writeFile(filePath, `fixture-${index}-${'x'.repeat(index + 1)}`);
    const stats = await lstat(filePath);
    findings.push({
      id: `finding-${index}`, path: filePath, name, kind: 'file', logicalBytes: stats.size,
      category: 'TEMPORARY', context: 'temp', modifiedAt: stats.mtime.toISOString(),
      classificationEvidence: 'KNOWN_TEMPORARY_PATH', confidence: 'HIGH', complete: true, itemCount: 1,
    });
  }
  const recommendations = findings.map(recommendOptimization);
  const plan = createSimulationPlan(findings, recommendations, recommendations.map((item) => item.id), root);
  const auditDirectory = await disposableDirectory('ncl-04b-audit-');
  return { root, findings, recommendations, plan, auditDirectory };
}

function executor(auditDirectory: string, overrides: Omit<Partial<SafeCleanupOptions>, 'auditDirectory'> = {}) {
  return new SafeCleanupExecutor({ destructiveActionsEnabled: true, ...overrides, auditDirectory });
}

function mutateItem(plan: SimulationPlan, changes: Partial<SimulationPlanItem>): SimulationPlan {
  return { ...plan, items: [{ ...plan.items[0], ...changes }] };
}

function nodeFileSystem(overrides: Partial<CleanupFileSystem> = {}): CleanupFileSystem {
  return {
    lstat, realpath, unlink: async (value) => { const { unlink } = await import('node:fs/promises'); await unlink(value); },
    access, freeBytes: async (value) => { const result = await statfs(value); return Number(result.bavail) * Number(result.bsize); },
    appendAudit: async (filePath, entry) => { await mkdir(path.dirname(filePath), { recursive: true }); await appendFile(filePath, `${entry}\n`); },
    ...overrides,
  };
}

describe('Safe Cleanup execution policy', () => {
  it('allowlists only known temp and package cache rule versions', () => {
    expect(executionAllowlist).toEqual([
      { ruleId: 'cleanup.known-user-temp', ruleVersion: 1, allowedRisk: 'LOW', removalMethod: 'DELETE', fileOnly: true },
      { ruleId: 'cleanup.known-package-cache', ruleVersion: 1, allowedRisk: 'LOW', removalMethod: 'DELETE', fileOnly: true },
    ]);
  });

  it('keeps the global kill switch closed unless explicitly enabled', async () => {
    const fixture = await createKnownTempPlan();
    const disabled = new SafeCleanupExecutor({ auditDirectory: fixture.auditDirectory, destructiveActionsEnabled: false });
    const confirmation = await disabled.prepare(fixture.plan);
    expect(confirmation.executionEnabled).toBe(false);
    await expect(disabled.execute(confirmation.confirmationId)).rejects.toThrow(/kill switch/i);
    await expect(access(fixture.findings[0].path)).resolves.toBeUndefined();
  });

  it('requires a known one-time explicit confirmation', async () => {
    const fixture = await createKnownTempPlan();
    const cleanup = executor(fixture.auditDirectory);
    await expect(cleanup.execute('forged')).rejects.toThrow(/Unknown/);
    const confirmation = await cleanup.prepare(fixture.plan);
    await cleanup.execute(confirmation.confirmationId);
    await expect(cleanup.execute(confirmation.confirmationId)).rejects.toThrow(/consumed/);
  });

  it('expires a confirmation instead of reusing stale authorization', async () => {
    const fixture = await createKnownTempPlan();
    let instant = new Date('2026-09-28T20:00:00.000Z');
    const cleanup = executor(fixture.auditDirectory, { confirmationTtlMs: 1, now: () => instant });
    const confirmation = await cleanup.prepare(fixture.plan);
    instant = new Date('2026-09-28T20:00:01.000Z');
    await expect(cleanup.execute(confirmation.confirmationId)).rejects.toThrow(/expired/);
    await expect(access(fixture.findings[0].path)).resolves.toBeUndefined();
  });

  it('freezes prepared confirmation items against mutation', async () => {
    const fixture = await createKnownTempPlan();
    const confirmation = await executor(fixture.auditDirectory).prepare(fixture.plan);
    expect(Object.isFrozen(confirmation)).toBe(true);
    expect(Object.isFrozen(confirmation.readyItems)).toBe(true);
    expect(Object.isFrozen(confirmation.readyItems[0])).toBe(true);
    expect(Object.isFrozen(confirmation.readyItems[0].simulationItem)).toBe(true);
  });

  it('rejects version mismatch and non-allowlisted rules', async () => {
    const fixture = await createKnownTempPlan();
    const mismatch = mutateItem(fixture.plan, { ruleVersion: 99 });
    expect((await executor(fixture.auditDirectory).prepare(mismatch)).readyItems).toHaveLength(0);
    const nodeModules = mutateItem(fixture.plan, { ruleId: 'optimize.node-modules', risk: 'REVIEW', intendedAction: 'OPTIMIZE' });
    expect((await executor(fixture.auditDirectory).prepare(nodeModules)).skippedItems[0].errorCode).toBe('RULE_NOT_ALLOWED');
  });

  it.each([
    ['review.downloads', 'REVIEW', 'REORGANIZE'],
    ['protect.user-data', 'HIGH', 'PROTECT'],
    ['optimize.large-file', 'REVIEW', 'MOVE'],
  ] as const)('never executes user-data rule %s', async (ruleId, risk, intendedAction) => {
    const fixture = await createKnownTempPlan();
    const plan = mutateItem(fixture.plan, { ruleId, risk, intendedAction });
    const confirmation = await executor(fixture.auditDirectory).prepare(plan);
    expect(confirmation.readyItems).toHaveLength(0);
    expect(confirmation.skippedItems[0].errorCode).toBe('RULE_NOT_ALLOWED');
  });

  it('keeps node_modules non-executable', async () => {
    const fixture = await createKnownTempPlan();
    const plan = mutateItem(fixture.plan, { ruleId: 'optimize.node-modules', ruleVersion: 1, risk: 'REVIEW', intendedAction: 'OPTIMIZE' });
    expect((await executor(fixture.auditDirectory).prepare(plan)).readyItems).toHaveLength(0);
  });
});

describe('Safe Cleanup revalidation', () => {
  it('permanently deletes only a confirmed allowlisted file and verifies absence', async () => {
    const fixture = await createKnownTempPlan();
    const cleanup = executor(fixture.auditDirectory);
    const confirmation = await cleanup.prepare(fixture.plan);
    const report = await cleanup.execute(confirmation.confirmationId);
    expect(report).toMatchObject({ status: 'COMPLETED', completedItems: 1, actualLogicalBytesRemoved: fixture.findings[0].logicalBytes });
    await expect(access(fixture.findings[0].path)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(report.items[0]).toMatchObject({ state: 'COMPLETED', removalMethod: 'DELETE' });
  });

  it('marks changed size as stale after confirmation', async () => {
    const fixture = await createKnownTempPlan();
    const cleanup = executor(fixture.auditDirectory);
    const confirmation = await cleanup.prepare(fixture.plan);
    await writeFile(fixture.findings[0].path, 'changed-size-content');
    const report = await cleanup.execute(confirmation.confirmationId);
    expect(report.items[0]).toMatchObject({ state: 'STALE', errorCode: 'STALE_DATA' });
    await expect(access(fixture.findings[0].path)).resolves.toBeUndefined();
  });

  it('marks changed modified time as stale even when size is unchanged', async () => {
    const fixture = await createKnownTempPlan();
    const cleanup = executor(fixture.auditDirectory);
    const confirmation = await cleanup.prepare(fixture.plan);
    const original = await readFile(fixture.findings[0].path);
    await writeFile(fixture.findings[0].path, original);
    const report = await cleanup.execute(confirmation.confirmationId);
    expect(report.items[0].state).toBe('STALE');
  });

  it('marks a disappeared file stale', async () => {
    const fixture = await createKnownTempPlan();
    const cleanup = executor(fixture.auditDirectory);
    const confirmation = await cleanup.prepare(fixture.plan);
    await rm(fixture.findings[0].path);
    const report = await cleanup.execute(confirmation.confirmationId);
    expect(report.items[0]).toMatchObject({ state: 'STALE', errorCode: 'ENOENT' });
  });

  it('never adds a new file created after confirmation', async () => {
    const fixture = await createKnownTempPlan();
    const cleanup = executor(fixture.auditDirectory);
    const confirmation = await cleanup.prepare(fixture.plan);
    const newPath = path.join(fixture.root, 'created-after-confirmation.tmp');
    await writeFile(newPath, 'preserve me');
    const report = await cleanup.execute(confirmation.confirmationId);
    expect(report.completedItems).toBe(1);
    await expect(readFile(newPath, 'utf8')).resolves.toBe('preserve me');
  });

  it('blocks path traversal and items outside the authorized target', async () => {
    const fixture = await createKnownTempPlan();
    const outside = path.join(path.dirname(fixture.root), 'outside.tmp');
    const plan = mutateItem(fixture.plan, { path: outside });
    const confirmation = await executor(fixture.auditDirectory).prepare(plan);
    expect(confirmation.skippedItems[0]).toMatchObject({ state: 'SKIPPED', errorCode: 'OUTSIDE_TARGET' });
  });

  it('protects configured application and repository roots', async () => {
    const fixture = await createKnownTempPlan();
    const cleanup = executor(fixture.auditDirectory, { protectedRoots: [fixture.root] });
    const confirmation = await cleanup.prepare(fixture.plan);
    expect(confirmation.skippedItems[0]).toMatchObject({ errorCode: 'PROTECTED_ROOT' });
  });

  it('protects system and synced paths before touching the filesystem', async () => {
    const fixture = await createKnownTempPlan();
    const system = { ...fixture.plan, targetPath: 'C:\\Windows\\Temp', items: [{ ...fixture.plan.items[0], path: 'C:\\Windows\\Temp\\x.tmp' }] };
    expect((await executor(fixture.auditDirectory).prepare(system)).skippedItems[0].errorCode).toBe('PROTECTED_PATH');
    const synced = { ...fixture.plan, targetPath: 'C:\\Users\\Ana\\OneDrive\\Temp', items: [{ ...fixture.plan.items[0], path: 'C:\\Users\\Ana\\OneDrive\\Temp\\x.tmp' }] };
    expect((await executor(fixture.auditDirectory).prepare(synced)).skippedItems[0].errorCode).toBe('PROTECTED_PATH');
    const corporateSynced = { ...fixture.plan, targetPath: 'C:\\Users\\Ana\\OneDrive - Empresa\\Temp', items: [{ ...fixture.plan.items[0], path: 'C:\\Users\\Ana\\OneDrive - Empresa\\Temp\\x.tmp' }] };
    expect((await executor(fixture.auditDirectory).prepare(corporateSynced)).skippedItems[0].errorCode).toBe('PROTECTED_PATH');
    const brandedDropbox = { ...fixture.plan, targetPath: 'C:\\Users\\Ana\\Dropbox (Empresa)\\Temp', items: [{ ...fixture.plan.items[0], path: 'C:\\Users\\Ana\\Dropbox (Empresa)\\Temp\\x.tmp' }] };
    expect((await executor(fixture.auditDirectory).prepare(brandedDropbox)).skippedItems[0].errorCode).toBe('PROTECTED_PATH');
  });

  it('rejects directories rather than recursively removing them', async () => {
    const fixture = await createKnownTempPlan();
    const plan = mutateItem(fixture.plan, { findingKind: 'folder' });
    const confirmation = await executor(fixture.auditDirectory).prepare(plan);
    expect(confirmation.skippedItems[0]).toMatchObject({ errorCode: 'FILE_ONLY' });
    await expect(access(fixture.root)).resolves.toBeUndefined();
  });

  it('marks a reparse point stale', async () => {
    const fixture = await createKnownTempPlan();
    const stats = await lstat(fixture.findings[0].path);
    const fs = nodeFileSystem({ lstat: vi.fn().mockResolvedValue({ ...stats, isSymbolicLink: () => true }) as CleanupFileSystem['lstat'] });
    const confirmation = await executor(fixture.auditDirectory, { fileSystem: fs }).prepare(fixture.plan);
    expect(confirmation.skippedItems[0]).toMatchObject({ state: 'STALE', errorCode: 'REPARSE_POINT' });
  });

  it('does not follow a real symlink when the platform permits creating one', async () => {
    const fixture = await createKnownTempPlan(['source.tmp']);
    const linkPath = path.join(fixture.root, 'link.tmp');
    try { await symlink(fixture.findings[0].path, linkPath, 'file'); } catch { return; }
    const linkStats = await lstat(linkPath);
    const item = { ...fixture.plan.items[0], path: linkPath, expectedLogicalBytes: linkStats.size, expectedModifiedAt: linkStats.mtime.toISOString(), identityEvidence: '' };
    const confirmation = await executor(fixture.auditDirectory).prepare({ ...fixture.plan, items: [item] });
    expect(confirmation.skippedItems[0].errorCode).toBe('REPARSE_POINT');
    await expect(access(fixture.findings[0].path)).resolves.toBeUndefined();
  });
});

describe('Safe Cleanup resilience and reporting', () => {
  it('keeps dry run non-destructive', async () => {
    const fixture = await createKnownTempPlan();
    const fs = nodeFileSystem({ unlink: vi.fn() });
    const confirmation = await executor(fixture.auditDirectory, { fileSystem: fs }).prepare(fixture.plan);
    expect(confirmation.readyItems).toHaveLength(1);
    expect(fs.unlink).not.toHaveBeenCalled();
    await expect(access(fixture.findings[0].path)).resolves.toBeUndefined();
  });

  it.each([['EBUSY', 'SKIPPED'], ['EACCES', 'FAILED']] as const)('handles %s without aggressive recovery', async (code, state) => {
    const fixture = await createKnownTempPlan();
    const failure = Object.assign(new Error(code), { code });
    const cleanup = executor(fixture.auditDirectory, { fileSystem: nodeFileSystem({ unlink: vi.fn().mockRejectedValue(failure) }) });
    const confirmation = await cleanup.prepare(fixture.plan);
    const report = await cleanup.execute(confirmation.confirmationId);
    expect(report.items[0]).toMatchObject({ state, errorCode: code });
    await expect(access(fixture.findings[0].path)).resolves.toBeUndefined();
  });

  it('continues safely after a partial item failure', async () => {
    const fixture = await createKnownTempPlan(['first.tmp', 'second.tmp']);
    let calls = 0;
    const base = nodeFileSystem();
    const cleanup = executor(fixture.auditDirectory, { fileSystem: { ...base, unlink: async (value) => { calls += 1; if (calls === 1) throw Object.assign(new Error('denied'), { code: 'EACCES' }); await base.unlink(value); } } });
    const confirmation = await cleanup.prepare(fixture.plan);
    const report = await cleanup.execute(confirmation.confirmationId);
    expect(report).toMatchObject({ status: 'PARTIAL', completedItems: 1, failedItems: 1 });
  });

  it('cancels before starting the next item and preserves a partial report', async () => {
    const fixture = await createKnownTempPlan(['first.tmp', 'second.tmp']);
    const cleanupRef: { current: SafeCleanupExecutor | null } = { current: null };
    const cleanup = executor(fixture.auditDirectory, { onProgress: (progress) => { if (progress.completed === 1) cleanupRef.current?.cancel(); } });
    cleanupRef.current = cleanup;
    const confirmation = await cleanup.prepare(fixture.plan);
    const report = await cleanup.execute(confirmation.confirmationId);
    expect(report).toMatchObject({ status: 'CANCELLED', completedItems: 1, cancelledItems: 1 });
    expect(await readFile(report.auditLogPath, 'utf8')).toMatch(/CANCELLED/);
  });

  it('fails closed if the audit log cannot be written before deletion', async () => {
    const fixture = await createKnownTempPlan();
    const fs = nodeFileSystem({ appendAudit: vi.fn().mockRejectedValue(Object.assign(new Error('audit denied'), { code: 'EACCES' })) });
    const cleanup = executor(fixture.auditDirectory, { fileSystem: fs });
    const confirmation = await cleanup.prepare(fixture.plan);
    await expect(cleanup.execute(confirmation.confirmationId)).rejects.toThrow(/audit denied/);
    await expect(access(fixture.findings[0].path)).resolves.toBeUndefined();
  });

  it('writes a local audit trail and separates estimated, actual, and free-space delta', async () => {
    const fixture = await createKnownTempPlan();
    const values = [1_000, 1_250];
    const cleanup = executor(fixture.auditDirectory, { fileSystem: nodeFileSystem({ freeBytes: vi.fn().mockImplementation(async () => values.shift() ?? 1_250) }) });
    const confirmation = await cleanup.prepare(fixture.plan);
    const report = await cleanup.execute(confirmation.confirmationId);
    expect(report.observedFreeBytesDelta).toBe(250);
    expect(report.estimatedReclaimableBytes).toBe(fixture.findings[0].logicalBytes);
    expect(report.actualLogicalBytesRemoved).toBe(fixture.findings[0].logicalBytes);
    const audit = await readFile(report.auditLogPath, 'utf8');
    expect(audit).toMatch(/OPERATION_STARTED/);
    expect(audit).toMatch(/ITEM_EXECUTING/);
    expect(audit).toMatch(/OPERATION_COMPLETED/);
  });

  it('creates a deeply immutable execution plan', async () => {
    const fixture = await createKnownTempPlan();
    const confirmation = await executor(fixture.auditDirectory).prepare(fixture.plan);
    const plan: CleanupExecutionPlan = {
      operationId: 'operation', simulationId: fixture.plan.id, targetPath: fixture.root,
      createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString(), confirmationId: confirmation.confirmationId,
      confirmationState: 'EXPLICITLY_CONFIRMED', items: [...confirmation.readyItems], estimatedReclaimableBytes: confirmation.estimatedReclaimableBytes,
    };
    const immutable = createImmutableExecutionPlan(plan);
    expect(Object.isFrozen(immutable)).toBe(true);
    expect(Object.isFrozen(immutable.items)).toBe(true);
    expect(Object.isFrozen(immutable.items[0])).toBe(true);
    expect(Object.isFrozen(immutable.items[0].simulationItem)).toBe(true);
  });
});
