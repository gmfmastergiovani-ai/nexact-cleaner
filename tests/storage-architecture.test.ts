import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { storageActionKinds, type StorageMetrics, type StorageTarget } from '../src/shared/contracts';

describe('storage-manager architecture', () => {
  it('models storage targets and capacity separately from analysis', () => {
    const target: StorageTarget = {
      id: 'target-1', displayName: 'Selected folder', kind: 'FOLDER', medium: 'UNKNOWN',
      location: 'C:\\Data', availability: 'AVAILABLE',
    };
    const metrics: StorageMetrics = {
      capacityBytes: 'unknown', usedBytes: 'unknown', freeBytes: 'unknown',
      analyzedBytes: 1024, reclaimableBytes: 'unknown',
    };

    expect(target.kind).toBe('FOLDER');
    expect(metrics).toMatchObject({ analyzedBytes: 1024, reclaimableBytes: 'unknown' });
  });

  it('keeps actions open to optimize, organize, protect, and clean', () => {
    expect(storageActionKinds).toEqual([
      'OPTIMIZE', 'CLEAN', 'MOVE', 'ARCHIVE', 'REORGANIZE', 'IGNORE', 'PROTECT',
    ]);
  });

  it('keeps Core independent from cleaner-specific contracts and modules', async () => {
    const coreSource = await readFile(path.join(process.cwd(), 'src/core/analysis-pipeline.ts'), 'utf8');
    expect(coreSource).not.toMatch(/CleanupCandidate|CleanupOperation|CleanupResult/);
    expect(coreSource).not.toMatch(/from\s+['"].*clean/i);
  });

  it('keeps the storage scanner independent from Action execution', async () => {
    const scannerSource = await readFile(path.join(process.cwd(), 'src/disk/scanner/disk-scanner.ts'), 'utf8');
    expect(scannerSource).not.toMatch(/ActionOperation|PreviewOnlyActionExecutor|\.execute\(/);
  });

  it('keeps diagnosis read-only and free from operational actions', async () => {
    const finderSource = await readFile(path.join(process.cwd(), 'src/disk/critical-point-finder.ts'), 'utf8');
    expect(finderSource).not.toMatch(/ActionOperation|PreviewOnlyActionExecutor|\.execute\(|reclaimableBytes/);
    expect(finderSource).not.toMatch(/delete|unlink|remove|rename|writeFile/i);
  });

  it('keeps the analyzer read-only and separate from Recommendation and Action', async () => {
    const analyzerSource = await readFile(path.join(process.cwd(), 'src/storage/analysis/storage-analyzer.ts'), 'utf8');
    const classifierSource = await readFile(path.join(process.cwd(), 'src/storage/analysis/classification-engine.ts'), 'utf8');
    expect(analyzerSource + classifierSource).not.toMatch(/ActionOperation|Recommendation|reclaimableBytes|\.execute\(/);
    expect(analyzerSource + classifierSource).not.toMatch(/unlink|writeFile|rmSync|rename\(/i);
  });

  it('keeps the recommendation engine browser-safe, preview-only and free from filesystem mutation', async () => {
    const engineSource = await readFile(path.join(process.cwd(), 'src/storage/optimization/recommendation-engine.ts'), 'utf8');
    expect(engineSource).not.toMatch(/node:fs|from\s+['"]fs|unlink|writeFile|rmSync|rename\(|shell\.trashItem/i);
    expect(engineSource).not.toMatch(/ActionOperation|PreviewOnlyActionExecutor|\.execute\(/);
    expect(engineSource).toMatch(/PREVIEW_ONLY/);
  });

  it('isolates destructive capability in the allowlisted safe executor', async () => {
    const executorSource = await readFile(path.join(process.cwd(), 'src/storage/cleanup/safe-cleanup-executor.ts'), 'utf8');
    expect(executorSource).toMatch(/executionAllowlist/);
    expect(executorSource).toMatch(/DESTRUCTIVE_ACTIONS_ENABLED/);
    expect(executorSource).toMatch(/fileSystem\.unlink/);
    expect(executorSource).not.toMatch(/rmSync|rm\([^)]*recursive|rmdir|rename\(|chmod|chown|takeown|taskkill|Stop-Process|shell\.trashItem/i);
  });
});
