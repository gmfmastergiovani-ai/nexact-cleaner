import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { DiagnosticSession } from '../dist-electron/disk/critical-point-finder.js';
import { DiskScanner } from '../dist-electron/disk/scanner/disk-scanner.js';

const input = process.argv[2];
if (!input) throw new Error('Usage: npm run probe:hotspots -- <directory>');
const rootPath = path.resolve(input);
const initialRss = process.memoryUsage().rss;
let peakRss = initialRss;
let firstInsightObservedMs;
let reportedTimeToFirstInsightMs;
const startedAt = performance.now();

const result = await new DiskScanner().scan(rootPath, {
  maxDiagnostics: 25,
  maxNavigationDepth: 3,
  onProgress: (progress) => {
    peakRss = Math.max(peakRss, process.memoryUsage().rss);
    if (progress.insight?.criticalPoints.length && firstInsightObservedMs === undefined) {
      firstInsightObservedMs = Math.round(performance.now() - startedAt);
      reportedTimeToFirstInsightMs = progress.timeToFirstInsightMs;
    }
  },
});

const session = new DiagnosticSession();
session.ingest(result);
const chain = [];
let target = rootPath;
for (let depth = 0; depth < 4; depth += 1) {
  const diagnosis = session.diagnosis(rootPath, target);
  if (diagnosis.requiresScan) break;
  chain.push({
    target: diagnosis.targetPath,
    complete: diagnosis.completeness,
    principal: diagnosis.principal && {
      path: diagnosis.principal.path,
      kind: diagnosis.principal.kind,
      logicalBytes: diagnosis.principal.logicalBytes,
      percentage: diagnosis.principal.percentage,
      criticality: diagnosis.principal.criticality,
      evidence: diagnosis.principal.evidence[0],
    },
  });
  if (diagnosis.principal?.kind !== 'folder' || !session.has(diagnosis.principal.path)) break;
  target = diagnosis.principal.path;
}

console.log(JSON.stringify({
  rootPath,
  scan: { status: result.status, complete: result.complete, ...result.metrics },
  timeToFirstInsightMs: reportedTimeToFirstInsightMs ?? null,
  firstInsightObservedMs: firstInsightObservedMs ?? null,
  approximatePeakRssDeltaMiB: Math.round(((peakRss - initialRss) / 1024 ** 2) * 10) / 10,
  retainedAggregations: result.directoryAggregations.length,
  rescansAvoided: session.rescansAvoided,
  chain,
  analysis: result.analysis && {
    completeness: result.analysis.completeness,
    logicalBytes: result.analysis.logicalBytes,
    files: result.analysis.files,
    timeToFirstAnalysisMs: result.analysis.timeToFirstAnalysisMs,
    categories: result.analysis.categories.filter((category) => category.logicalBytes > 0),
    topExtensionsByBytes: result.analysis.extensionsByBytes.slice(0, 10),
    topExtensionsByCount: result.analysis.extensionsByCount.slice(0, 10),
    largeFiles: result.analysis.largeFiles.slice(0, 10),
    developmentContexts: result.analysis.developmentContexts,
  },
  errors: result.errors,
}, null, 2));
