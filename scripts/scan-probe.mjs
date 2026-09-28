import path from 'node:path';
import { DiskScanner } from '../dist-electron/disk/scanner/disk-scanner.js';

const input = process.argv[2];
if (!input) throw new Error('Usage: npm run probe:scanner -- <directory>');
const rootPath = path.resolve(input);
const initialRss = process.memoryUsage().rss;
let peakRss = initialRss;
const result = await new DiskScanner().scan(rootPath, {
  maxDiagnostics: 25,
  onProgress: () => { peakRss = Math.max(peakRss, process.memoryUsage().rss); },
});

console.log(JSON.stringify({
  rootPath,
  status: result.status,
  complete: result.complete,
  metrics: result.metrics,
  throughputItemsPerSecond: Math.round(
    (result.metrics.files + result.metrics.folders + result.metrics.skipped) /
    Math.max(result.metrics.durationMs / 1_000, 0.001),
  ),
  approximatePeakRssDeltaMiB: Math.round(((peakRss - initialRss) / 1024 ** 2) * 10) / 10,
  retainedAggregations: result.directoryAggregations.length,
  criticalPoints: result.criticalPoints.slice(0, 5),
  errors: result.errors,
  skippedItems: result.skippedItems,
}, null, 2));
