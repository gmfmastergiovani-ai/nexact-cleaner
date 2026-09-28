import path from 'node:path';
import { findCriticalPoints } from '../critical-point-finder.js';
import type {
  ConsumptionPoint,
  ScanError,
  ScanProgress,
  ScanResult,
} from '../../shared/contracts.js';
import { nodeScannerFileSystem, type ScannerFileSystem } from './file-system.js';

export interface ScanOptions {
  signal?: AbortSignal;
  onProgress?: (progress: ScanProgress) => void;
  progressEvery?: number;
  maxCriticalPoints?: number;
}

interface PendingDirectory {
  path: string;
  bucket: number;
}

function errorDetails(error: unknown, itemPath: string): ScanError {
  const value = error as NodeJS.ErrnoException;
  return {
    path: itemPath,
    code: value.code ?? 'UNKNOWN',
    message: value.message ?? String(error),
  };
}

export class DiskScanner {
  constructor(private readonly fileSystem: ScannerFileSystem = nodeScannerFileSystem) {}

  async scan(rootPath: string, options: ScanOptions = {}): Promise<ScanResult> {
    const startedAt = performance.now();
    const progressEvery = Math.max(1, options.progressEvery ?? 250);
    const errors: ScanError[] = [];
    const points: ConsumptionPoint[] = [];
    const pending: PendingDirectory[] = [];
    const visited = new Set<string>();
    let files = 0;
    let folders = 0;
    let logicalBytes = 0;
    let processed = 0;
    let cancelled = false;

    const progress = (): ScanProgress => ({
      rootPath,
      phase: 'scanning',
      files,
      folders,
      logicalBytes,
      errors: errors.length,
      durationMs: Math.round(performance.now() - startedAt),
    });

    const recordError = (error: unknown, itemPath: string) => {
      const detail = errorDetails(error, itemPath);
      // Files disappearing during a scan are expected and do not make the scan fail.
      if (detail.code !== 'ENOENT') errors.push(detail);
    };

    const inspectEntries = async (directoryPath: string, bucket: number | null) => {
      let entries;
      try {
        entries = await this.fileSystem.readDirectory(directoryPath);
      } catch (error) {
        recordError(error, directoryPath);
        return;
      }

      for (const entry of entries) {
        if (options.signal?.aborted) {
          cancelled = true;
          return;
        }

        const itemPath = path.join(directoryPath, entry.name);
        if (entry.isSymbolicLink()) continue;

        if (entry.isDirectory()) {
          folders += 1;
          const pointIndex = bucket ?? points.push({
            name: entry.name,
            path: itemPath,
            kind: 'folder',
            logicalBytes: 0,
            occupiedBytes: 'unknown',
          }) - 1;
          pending.push({ path: itemPath, bucket: pointIndex });
        } else if (entry.isFile()) {
          try {
            const stat = await this.fileSystem.stat(itemPath);
            files += 1;
            logicalBytes += stat.size;
            if (bucket === null) {
              points.push({
                name: entry.name,
                path: itemPath,
                kind: 'file',
                logicalBytes: stat.size,
                occupiedBytes: 'unknown',
              });
            } else {
              points[bucket].logicalBytes += stat.size;
            }
          } catch (error) {
            recordError(error, itemPath);
          }
        }

        processed += 1;
        if (processed % progressEvery === 0) options.onProgress?.(progress());
      }
    };

    await inspectEntries(rootPath, null);

    while (pending.length > 0 && !cancelled) {
      if (options.signal?.aborted) {
        cancelled = true;
        break;
      }

      const current = pending.pop()!;
      try {
        const canonicalPath = (await this.fileSystem.realPath(current.path)).toLocaleLowerCase();
        if (visited.has(canonicalPath)) continue;
        visited.add(canonicalPath);
      } catch (error) {
        recordError(error, current.path);
        continue;
      }
      await inspectEntries(current.path, current.bucket);
    }

    options.onProgress?.(progress());

    return {
      rootPath,
      metrics: {
        files,
        folders,
        logicalBytes,
        errors: errors.length,
        durationMs: Math.round(performance.now() - startedAt),
      },
      criticalPoints: findCriticalPoints(points, options.maxCriticalPoints ?? 10),
      errors,
      cancelled,
    };
  }
}
