import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { DiskScanner } from '../dist-electron/disk/scanner/disk-scanner.js';

const extensions = ['pdf', 'jpg', 'mp4', 'zip', 'exe', 'ts', 'vhdx', 'sqlite', 'dwg', 'bin'];

class SyntheticFileSystem {
  constructor(directoryCount, filesPerDirectory) { this.directoryCount = directoryCount; this.filesPerDirectory = filesPerDirectory; }
  async *openDirectory(itemPath) {
    if (itemPath === 'synthetic') {
      for (let index = 0; index < this.directoryCount; index += 1) {
        const known = ['node_modules', 'dist', 'build', '.cache'][index];
        yield this.entry(known ?? `dir-${index}`, 'directory');
      }
      return;
    }
    for (let index = 0; index < this.filesPerDirectory; index += 1) yield this.entry(`file-${index}.${extensions[index % extensions.length]}`, 'file');
  }
  entry(name, kind) { return { name, isDirectory: () => kind === 'directory', isFile: () => kind === 'file', isSymbolicLink: () => false, isReparsePoint: () => false }; }
  async stat(itemPath) { const index = Number(path.basename(itemPath).match(/\d+/)?.[0] ?? 0); return { size: (index % 4096) + 1, occupiedBytes: 'unknown', availability: 'LOCAL' }; }
  async realPath(itemPath) { return itemPath; }
}

async function measure(enableAnalysis, directoryCount = 100, filesPerDirectory = 1_000) {
  const initialRss = process.memoryUsage().rss;
  let peakRss = initialRss;
  const startedAt = performance.now();
  const result = await new DiskScanner(new SyntheticFileSystem(directoryCount, filesPerDirectory)).scan('synthetic', {
    enableAnalysis,
    progressEvery: 1_000,
    maxAggregations: 250,
    onProgress: () => { peakRss = Math.max(peakRss, process.memoryUsage().rss); },
  });
  const durationMs = performance.now() - startedAt;
  return {
    durationMs,
    throughputItemsPerSecond: Math.round((result.metrics.files + result.metrics.folders) / (durationMs / 1_000)),
    approximatePeakRssDeltaMiB: Math.round(((peakRss - initialRss) / 1024 ** 2) * 10) / 10,
    timeToFirstAnalysisMs: result.analysis?.timeToFirstAnalysisMs ?? null,
  };
}

await measure(false, 10, 100);
await measure(true, 10, 100);
const withoutSamples = [];
const withSamples = [];
for (let index = 0; index < 3; index += 1) {
  withoutSamples.push(await measure(false));
  withSamples.push(await measure(true));
}
const median = (samples) => [...samples].sort((left, right) => left.durationMs - right.durationMs)[Math.floor(samples.length / 2)];
const withoutClassification = median(withoutSamples);
const withClassification = median(withSamples);
console.log(JSON.stringify({
  generatedAt: new Date().toISOString(),
  items: 100_100,
  withoutClassification,
  withClassification,
  overheadPercent: Math.round(((withClassification.durationMs - withoutClassification.durationMs) / withoutClassification.durationMs) * 10_000) / 100,
  samples: { withoutClassification: withoutSamples, withClassification: withSamples },
}, null, 2));
