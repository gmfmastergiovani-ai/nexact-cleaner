import path from 'node:path';
import { DiskScanner } from '../dist-electron/disk/scanner/disk-scanner.js';

class SyntheticFileSystem {
  constructor(directoryCount, filesPerDirectory) {
    this.directoryCount = directoryCount;
    this.filesPerDirectory = filesPerDirectory;
  }

  async *openDirectory(itemPath) {
    if (itemPath === 'synthetic') {
      for (let index = 0; index < this.directoryCount; index += 1) {
        yield this.entry(`dir-${index}`, 'directory');
      }
      return;
    }
    for (let index = 0; index < this.filesPerDirectory; index += 1) {
      yield this.entry(`file-${index}.bin`, 'file');
    }
  }

  entry(name, kind) {
    return {
      name,
      isDirectory: () => kind === 'directory',
      isFile: () => kind === 'file',
      isSymbolicLink: () => false,
      isReparsePoint: () => false,
    };
  }

  async stat(itemPath) {
    const index = Number(path.basename(itemPath).match(/\d+/)?.[0] ?? 0);
    return { size: (index % 1_024) + 1, occupiedBytes: 'unknown', availability: 'LOCAL' };
  }

  async realPath(itemPath) {
    return itemPath;
  }
}

async function run(label, directoryCount, filesPerDirectory) {
  const totalItems = directoryCount + directoryCount * filesPerDirectory;
  const initialRss = process.memoryUsage().rss;
  let peakRss = initialRss;
  const startedAt = performance.now();
  const result = await new DiskScanner(new SyntheticFileSystem(directoryCount, filesPerDirectory)).scan(
    'synthetic',
    {
      progressEvery: 1_000,
      maxAggregations: 250,
      onProgress: () => { peakRss = Math.max(peakRss, process.memoryUsage().rss); },
    },
  );
  const durationMs = performance.now() - startedAt;
  return {
    label,
    items: totalItems,
    files: result.metrics.files,
    folders: result.metrics.folders,
    durationMs: Math.round(durationMs),
    throughputItemsPerSecond: Math.round(totalItems / (durationMs / 1_000)),
    approximatePeakRssDeltaMiB: Math.round(((peakRss - initialRss) / 1024 ** 2) * 10) / 10,
    retainedAggregations: result.directoryAggregations.length,
    retainedRootConsumers: result.criticalPoints.length,
    status: result.status,
  };
}

const results = [
  await run('10k', 100, 100),
  await run('100k', 100, 1_000),
  await run('1m', 100, 10_000),
];
console.log(JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));
