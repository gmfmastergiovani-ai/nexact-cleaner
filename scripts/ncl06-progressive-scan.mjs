import path from 'node:path';
import { DiskScanner } from '../dist-electron/disk/scanner/disk-scanner.js';

const target = path.resolve(process.argv[2] ?? process.env.SystemDrive ?? 'C:\\');
const cancelAfterMs = Math.max(25, Number(process.argv[3] ?? 2_000));
const controller = new AbortController();
const initialRss = process.memoryUsage().rss;
let peakRss = initialRss;
let progressEvents = 0;
let lastProgress = null;
const timer = setTimeout(() => controller.abort(), cancelAfterMs);
const startedAt = performance.now();

const result = await new DiskScanner().scan(target, {
  signal: controller.signal,
  maxDiagnostics: 25,
  maxNavigationDepth: 2,
  progressEvery: 250,
  onProgress: (progress) => {
    progressEvents += 1;
    lastProgress = progress;
    peakRss = Math.max(peakRss, process.memoryUsage().rss);
  },
});
clearTimeout(timer);

console.log(JSON.stringify({
  target,
  requestedCancellationMs: cancelAfterMs,
  observedDurationMs: Math.round(performance.now() - startedAt),
  status: result.status,
  complete: result.complete,
  cancelled: result.cancelled,
  metrics: result.metrics,
  progressEvents,
  lastProgress: lastProgress && {
    files: lastProgress.files,
    folders: lastProgress.folders,
    logicalBytes: lastProgress.logicalBytes,
    errors: lastProgress.errors,
    skipped: lastProgress.skipped,
  },
  approximatePeakRssDeltaMiB: Math.round(((peakRss - initialRss) / 1024 ** 2) * 10) / 10,
  retainedAggregations: result.directoryAggregations.length,
  diagnosticSamples: {
    errors: result.errors.slice(0, 5).map(({ code }) => code),
    skips: result.skippedItems.slice(0, 5).map(({ reason }) => reason),
  },
}, null, 2));
