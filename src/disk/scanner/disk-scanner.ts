import path from 'node:path';
import type {
  ConsumptionPoint,
  DirectoryAggregation,
  KnownOrUnknown,
  ScanError,
  ScanProgress,
  ScanResult,
  ScanSkip,
  ScanSkipReason,
  StorageAnalysis,
} from '../../shared/contracts.js';
import { findCriticalPoints } from '../critical-point-finder.js';
import { StorageAnalyzer, type StorageAnalyzerOptions } from '../../storage/analysis/storage-analyzer.js';
import { nodeScannerFileSystem, type ScannerFileSystem } from './file-system.js';

export interface ScanOptions {
  signal?: AbortSignal;
  isCancelled?: () => boolean;
  onProgress?: (progress: ScanProgress) => void;
  progressEvery?: number;
  maxCriticalPoints?: number;
  maxDiagnostics?: number;
  maxNavigationDepth?: number;
  maxAggregations?: number;
  enableAnalysis?: boolean;
  analysis?: StorageAnalyzerOptions;
}

interface DirectoryTotals {
  logicalBytes: number;
  occupiedBytes: KnownOrUnknown;
  files: number;
  folders: number;
  complete: boolean;
  analysis?: StorageAnalysis;
}

function errorDetails(error: unknown, itemPath: string): ScanError {
  const value = error as NodeJS.ErrnoException;
  return { path: itemPath, code: value.code ?? 'UNKNOWN', message: value.message ?? String(error) };
}

function percentage(bytes: number, total: number): number | 'unknown' {
  return total > 0 ? Math.round((bytes / total) * 100_00) / 100 : 'unknown';
}

class TopConsumers {
  private readonly points: ConsumptionPoint[] = [];

  constructor(private readonly limit: number) {}

  add(point: ConsumptionPoint) {
    if (this.limit === 0) return;
    this.points.push(point);
    this.points.splice(0, this.points.length, ...findCriticalPoints(this.points, this.limit));
  }

  values(total: number, complete: boolean): ConsumptionPoint[] {
    return findCriticalPoints(this.points, this.limit)
      .map((point) => ({ ...point, percentage: complete ? percentage(point.logicalBytes, total) : 'unknown' }));
  }
}

export class DiskScanner {
  constructor(private readonly fileSystem: ScannerFileSystem = nodeScannerFileSystem) {}

  async scan(rootPath: string, options: ScanOptions = {}): Promise<ScanResult> {
    const startedAt = performance.now();
    const progressEvery = Math.max(1, options.progressEvery ?? 250);
    const maxCriticalPoints = Math.max(0, options.maxCriticalPoints ?? 10);
    const maxDiagnostics = Math.max(0, options.maxDiagnostics ?? 1_000);
    const maxNavigationDepth = Math.max(0, options.maxNavigationDepth ?? 2);
    const maxAggregations = Math.max(1, options.maxAggregations ?? 1_000);
    const errors: ScanError[] = [];
    const skippedItems: ScanSkip[] = [];
    const aggregationRecords: Array<{ depth: number; value: DirectoryAggregation }> = [];
    const visited = new Set<string>();
    let files = 0;
    let folders = 0;
    let logicalBytes = 0;
    let errorCount = 0;
    let skipped = 0;
    let cloudOnlyFiles = 0;
    let processed = 0;
    let cancelled = false;
    let firstInsightMs: number | undefined;
    let firstAnalysisMs: number | undefined;
    let rootPreview: DirectoryAggregation | undefined;
    const shouldCancel = () => options.signal?.aborted === true || options.isCancelled?.() === true;
    const analysisEnabled = options.enableAnalysis ?? true;

    const progress = (): ScanProgress => ({
      rootPath,
      phase: 'scanning',
      progressPercent: 'unknown',
      files,
      folders,
      logicalBytes,
      errors: errorCount,
      skipped,
      cloudOnlyFiles,
      durationMs: Math.round(performance.now() - startedAt),
      ...(rootPreview ? { insight: rootPreview, timeToFirstInsightMs: firstInsightMs } : {}),
    });

    const emitProgress = () => {
      processed += 1;
      if (processed % progressEvery === 0) options.onProgress?.(progress());
    };

    const recordSkip = (itemPath: string, reason: ScanSkipReason) => {
      skipped += 1;
      if (skippedItems.length < maxDiagnostics) skippedItems.push({ path: itemPath, reason });
    };

    const recordError = (error: unknown, itemPath: string) => {
      const detail = errorDetails(error, itemPath);
      if (detail.code === 'ENOENT') {
        recordSkip(itemPath, 'DISAPPEARED');
        return;
      }
      errorCount += 1;
      if (errors.length < maxDiagnostics) errors.push(detail);
    };

    const scanDirectory = async (directoryPath: string, depth: number): Promise<DirectoryTotals> => {
      if (shouldCancel()) {
        cancelled = true;
        return { logicalBytes: 0, occupiedBytes: 'unknown', files: 0, folders: 0, complete: false };
      }

      try {
        const canonicalPath = (await this.fileSystem.realPath(directoryPath)).toLocaleLowerCase();
        if (visited.has(canonicalPath)) {
          recordSkip(directoryPath, 'DUPLICATE_PATH');
          return { logicalBytes: 0, occupiedBytes: 'unknown', files: 0, folders: 0, complete: false };
        }
        visited.add(canonicalPath);
      } catch (error) {
        recordError(error, directoryPath);
        return { logicalBytes: 0, occupiedBytes: 'unknown', files: 0, folders: 0, complete: false };
      }

      const top = new TopConsumers(maxCriticalPoints);
      const analyzer = analysisEnabled ? new StorageAnalyzer(directoryPath, options.analysis) : undefined;
      let directoryLogicalBytes = 0;
      let directoryOccupiedBytes = 0;
      let occupiedKnown = true;
      let directoryFiles = 0;
      let directoryFolders = 0;
      const errorsAtStart = errorCount;
      const skippedAtStart = skipped;

      try {
        for await (const entry of this.fileSystem.openDirectory(directoryPath)) {
          if (shouldCancel()) {
            cancelled = true;
            break;
          }

          const itemPath = path.join(directoryPath, entry.name);
          if (entry.isReparsePoint() || entry.isSymbolicLink()) {
            recordSkip(itemPath, entry.isSymbolicLink() ? 'SYMBOLIC_LINK' : 'REPARSE_POINT');
            emitProgress();
            continue;
          }

          if (entry.isDirectory()) {
            folders += 1;
            const child = await scanDirectory(itemPath, depth + 1);
            directoryLogicalBytes += child.logicalBytes;
            directoryFiles += child.files;
            directoryFolders += child.folders + 1;
            if (child.analysis) analyzer?.merge(child.analysis);
            if (child.occupiedBytes === 'unknown') occupiedKnown = false;
            else directoryOccupiedBytes += child.occupiedBytes;
            top.add({
              name: entry.name,
              path: itemPath,
              kind: 'folder',
              logicalBytes: child.logicalBytes,
              occupiedBytes: child.occupiedBytes,
              availability: 'LOCAL',
              percentage: 'unknown',
              files: child.files,
              folders: child.folders,
              complete: child.complete,
            });
          } else if (entry.isFile()) {
            try {
              const stat = await this.fileSystem.stat(itemPath);
              files += 1;
              logicalBytes += stat.size;
              directoryLogicalBytes += stat.size;
              directoryFiles += 1;
              if (analyzer) {
                analyzer.observeFile(itemPath, stat.size, { modifiedAt: stat.modifiedAt, createdAt: stat.createdAt });
                firstAnalysisMs ??= Math.round(performance.now() - startedAt);
              }
              if (stat.availability === 'CLOUD_ONLY') cloudOnlyFiles += 1;
              if (stat.occupiedBytes === 'unknown') occupiedKnown = false;
              else directoryOccupiedBytes += stat.occupiedBytes;
              top.add({
                name: entry.name,
                path: itemPath,
                kind: 'file',
                logicalBytes: stat.size,
                occupiedBytes: stat.occupiedBytes,
                availability: stat.availability,
                percentage: 'unknown',
                files: 1,
                folders: 0,
                complete: true,
              });
            } catch (error) {
              recordError(error, itemPath);
            }
          } else {
            recordSkip(itemPath, 'UNSUPPORTED_ITEM');
          }

          emitProgress();
          if (depth === 0) {
            const previewComplete = false;
            rootPreview = {
              path: directoryPath,
              analyzedBytes: directoryLogicalBytes,
              criticalPoints: top.values(directoryLogicalBytes, previewComplete),
              complete: previewComplete,
              ...(analyzer ? { analysis: analyzer.finalize(false, firstAnalysisMs ?? null) } : {}),
            };
            firstInsightMs ??= Math.round(performance.now() - startedAt);
          }
          if (cancelled) break;
        }
      } catch (error) {
        recordError(error, directoryPath);
      }

      const directoryComplete = !cancelled && errorCount === errorsAtStart && skipped === skippedAtStart;
      const criticalPoints = top.values(directoryLogicalBytes, directoryComplete);
      const directoryAnalysis = analyzer?.finalize(
        directoryComplete,
        depth === 0 ? (firstAnalysisMs ?? null) : null,
      );
      if (depth <= maxNavigationDepth) {
        const value: DirectoryAggregation = {
          path: directoryPath,
          analyzedBytes: directoryLogicalBytes,
          criticalPoints,
          complete: directoryComplete,
          ...(directoryAnalysis ? { analysis: directoryAnalysis } : {}),
        };
        if (aggregationRecords.length < maxAggregations) {
          aggregationRecords.push({ depth, value });
        } else {
          const deepestDepth = Math.max(...aggregationRecords.map((record) => record.depth));
          if (depth < deepestDepth) {
            const replaceIndex = aggregationRecords.findIndex((record) => record.depth === deepestDepth);
            aggregationRecords[replaceIndex] = { depth, value };
          }
        }
      }

      return {
        logicalBytes: directoryLogicalBytes,
        occupiedBytes: occupiedKnown ? directoryOccupiedBytes : 'unknown',
        files: directoryFiles,
        folders: directoryFolders,
        complete: directoryComplete,
        ...(directoryAnalysis ? { analysis: directoryAnalysis } : {}),
      };
    };

    await scanDirectory(rootPath, 0);
    options.onProgress?.(progress());
    const directoryAggregations = aggregationRecords.map((record) => record.value);
    const rootAggregation = directoryAggregations.find((entry) => entry.path === rootPath);
    const status = cancelled ? 'CANCELLED' : 'COMPLETED';

    return {
      rootPath,
      metrics: {
        files,
        folders,
        logicalBytes,
        errors: errorCount,
        skipped,
        cloudOnlyFiles,
        durationMs: Math.round(performance.now() - startedAt),
      },
      criticalPoints: rootAggregation?.criticalPoints ?? [],
      directoryAggregations,
      errors,
      skippedItems,
      status,
      complete: rootAggregation?.complete ?? false,
      cancelled,
      ...(rootAggregation?.analysis ? { analysis: rootAggregation.analysis } : {}),
    };
  }
}
