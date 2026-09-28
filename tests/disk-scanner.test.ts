import { describe, expect, it } from 'vitest';
import { DiskScanner } from '../src/disk/scanner/disk-scanner';
import type { DirectoryEntry, ScannerFileSystem } from '../src/disk/scanner/file-system';

type Node = { type: 'file'; size: number } | { type: 'folder'; children: Record<string, Node> };

const file = (size: number): Node => ({ type: 'file', size });
const folder = (children: Record<string, Node> = {}): Node => ({ type: 'folder', children });

function error(code: string, message = code) {
  return Object.assign(new Error(message), { code });
}

class MemoryFileSystem implements ScannerFileSystem {
  denied = new Set<string>();
  disappearing = new Set<string>();
  aliases = new Map<string, string>();
  symbolicLinks = new Set<string>();
  reparsePoints = new Set<string>();
  cloudOnly = new Set<string>();

  constructor(private readonly root: Node) {}

  private find(itemPath: string): Node {
    const parts = itemPath.replaceAll('\\', '/').split('/').filter(Boolean);
    let current = this.root;
    for (const part of parts.slice(1)) {
      if (current.type !== 'folder' || !current.children[part]) throw error('ENOENT');
      current = current.children[part];
    }
    return current;
  }

  async *openDirectory(itemPath: string): AsyncIterable<DirectoryEntry> {
    if (this.denied.has(itemPath)) throw error('EACCES', 'Access denied');
    const node = this.find(itemPath);
    if (node.type !== 'folder') throw error('ENOTDIR');
    for (const [name, child] of Object.entries(node.children)) {
      const childPath = `${itemPath}\\${name}`;
      yield {
        name,
        isDirectory: () => child.type === 'folder',
        isFile: () => child.type === 'file',
        isSymbolicLink: () => this.symbolicLinks.has(childPath),
        isReparsePoint: () => this.reparsePoints.has(childPath) || this.symbolicLinks.has(childPath),
      };
    }
  }

  async stat(itemPath: string) {
    if (this.disappearing.has(itemPath)) throw error('ENOENT', 'Removed during scan');
    const node = this.find(itemPath);
    if (node.type !== 'file') throw error('EISDIR');
    return {
      size: node.size,
      occupiedBytes: 'unknown' as const,
      availability: this.cloudOnly.has(itemPath) ? 'CLOUD_ONLY' as const : 'LOCAL' as const,
    };
  }

  async realPath(itemPath: string) {
    return this.aliases.get(itemPath) ?? itemPath;
  }
}

describe('DiskScanner', () => {
  it('scans an empty folder', async () => {
    const result = await new DiskScanner(new MemoryFileSystem(folder())).scan('root');
    expect(result.metrics).toMatchObject({ files: 0, folders: 0, logicalBytes: 0, errors: 0, skipped: 0 });
    expect(result.status).toBe('COMPLETED');
    expect(result.criticalPoints).toEqual([]);
  });

  it('counts nested content without retaining the tree', async () => {
    const fs = new MemoryFileSystem(folder({
      docs: folder({ archive: folder({ 'report.pdf': file(200) }), 'notes.txt': file(25) }),
      'readme.txt': file(5),
    }));
    const result = await new DiskScanner(fs).scan('root');
    expect(result.metrics).toMatchObject({ files: 3, folders: 2, logicalBytes: 230 });
    expect(result.criticalPoints[0]).toMatchObject({ name: 'docs', logicalBytes: 225 });
  });

  it('orders immediate children by their complete logical size', async () => {
    const fs = new MemoryFileSystem(folder({
      small: folder({ a: file(10) }),
      large: folder({ a: file(500), b: file(100) }),
      medium: file(200),
    }));
    const result = await new DiskScanner(fs).scan('root');
    expect(result.criticalPoints.map((point) => point.name)).toEqual(['large', 'medium', 'small']);
  });

  it('records access errors and continues', async () => {
    const fs = new MemoryFileSystem(folder({ blocked: folder({ secret: file(100) }), visible: file(20) }));
    fs.denied.add('root\\blocked');
    const result = await new DiskScanner(fs).scan('root');
    expect(result.metrics).toMatchObject({ files: 1, logicalBytes: 20, errors: 1 });
    expect(result.errors[0].code).toBe('EACCES');
    expect(result.complete).toBe(false);
    expect(result.criticalPoints[0].percentage).toBe('unknown');
  });

  it('tolerates an item removed during analysis', async () => {
    const fs = new MemoryFileSystem(folder({ stable: file(30), fleeting: file(70) }));
    fs.disappearing.add('root\\fleeting');
    const result = await new DiskScanner(fs).scan('root');
    expect(result.metrics).toMatchObject({ files: 1, logicalBytes: 30, errors: 0, skipped: 1 });
    expect(result.skippedItems[0].reason).toBe('DISAPPEARED');
  });

  it('prevents loops when two directories resolve to the same canonical path', async () => {
    const fs = new MemoryFileSystem(folder({ first: folder({ a: file(10) }), second: folder({ b: file(20) }) }));
    fs.aliases.set('root\\first', 'same');
    fs.aliases.set('root\\second', 'same');
    const result = await new DiskScanner(fs).scan('root');
    expect(result.metrics.folders).toBe(2);
    expect(result.metrics.files).toBe(1);
  });

  it('supports cooperative cancellation', async () => {
    const children = Object.fromEntries(Array.from({ length: 5_000 }, (_, index) => [`file-${index}`, file(1)]));
    const fs = new MemoryFileSystem(folder(children));
    const controller = new AbortController();
    const result = await new DiskScanner(fs).scan('root', {
      signal: controller.signal,
      progressEvery: 1_000,
      onProgress: () => controller.abort(),
    });
    expect(result.cancelled).toBe(true);
    expect(result.status).toBe('CANCELLED');
    expect(result.complete).toBe(false);
    expect(result.metrics.files).toBe(1_000);
    expect(result.metrics.logicalBytes).toBe(1_000);
  });

  it('streams a wide directory while retaining only the configured top consumers', async () => {
    const children = Object.fromEntries(Array.from({ length: 10_000 }, (_, index) => [`file-${index}`, file(index)]));
    const result = await new DiskScanner(new MemoryFileSystem(folder(children))).scan('root', {
      maxCriticalPoints: 7,
    });
    expect(result.metrics.files).toBe(10_000);
    expect(result.criticalPoints).toHaveLength(7);
    expect(result.criticalPoints[0]).toMatchObject({ name: 'file-9999', logicalBytes: 9_999 });
  });

  it('handles a deep structure without a synchronous stack overflow', async () => {
    let tree = folder({ payload: file(4_096) });
    for (let depth = 0; depth < 300; depth += 1) tree = folder({ [`level-${depth}`]: tree });
    const result = await new DiskScanner(new MemoryFileSystem(tree)).scan('root');
    expect(result.metrics).toMatchObject({ files: 1, folders: 300, logicalBytes: 4_096 });
  });

  it('counts large files without integer truncation and defines ranking percentage over analyzed bytes', async () => {
    const fiveGiB = 5 * 1024 ** 3;
    const result = await new DiskScanner(new MemoryFileSystem(folder({ huge: file(fiveGiB), other: file(fiveGiB) }))).scan('root');
    expect(result.metrics.logicalBytes).toBe(10 * 1024 ** 3);
    expect(result.criticalPoints[0].percentage).toBe(50);
  });

  it('skips symbolic links and other reparse points without traversing them', async () => {
    const fs = new MemoryFileSystem(folder({
      link: folder({ hidden: file(100) }),
      junction: folder({ hidden: file(200) }),
      visible: file(10),
    }));
    fs.symbolicLinks.add('root\\link');
    fs.reparsePoints.add('root\\junction');
    const result = await new DiskScanner(fs).scan('root');
    expect(result.metrics).toMatchObject({ files: 1, folders: 0, logicalBytes: 10, skipped: 2 });
    expect(result.skippedItems.map((item) => item.reason)).toEqual(['SYMBOLIC_LINK', 'REPARSE_POINT']);
  });

  it('records cloud-only metadata without reading file content', async () => {
    const fs = new MemoryFileSystem(folder({ placeholder: file(1_024) }));
    fs.cloudOnly.add('root\\placeholder');
    const result = await new DiskScanner(fs).scan('root');
    expect(result.metrics.cloudOnlyFiles).toBe(1);
    expect(result.criticalPoints[0]).toMatchObject({ availability: 'CLOUD_ONLY', logicalBytes: 1_024 });
  });

  it('retains bounded child aggregations for exploration without a rescan', async () => {
    const fs = new MemoryFileSystem(folder({
      Users: folder({ Alice: folder({ data: file(60) }), Bob: folder({ data: file(40) }) }),
      'system.bin': file(100),
    }));
    const result = await new DiskScanner(fs).scan('root', { maxNavigationDepth: 2 });
    const users = result.directoryAggregations.find((entry) => entry.path === 'root\\Users');
    expect(result.criticalPoints.find((point) => point.name === 'Users')?.percentage).toBe(50);
    expect(users?.criticalPoints.map((point) => [point.name, point.logicalBytes])).toEqual([
      ['Alice', 60], ['Bob', 40],
    ]);
  });

  it('emits a progressive first insight before the final result', async () => {
    const insights: number[] = [];
    await new DiskScanner(new MemoryFileSystem(folder({ first: file(10), second: file(20) }))).scan('root', {
      progressEvery: 1,
      onProgress: (value) => {
        if (value.insight) insights.push(value.insight.criticalPoints.length);
      },
    });
    expect(insights.length).toBeGreaterThan(0);
    expect(insights[0]).toBe(1);
  });

  it('integrates analyzer data into reusable directory aggregations', async () => {
    const fs = new MemoryFileSystem(folder({
      Project: folder({ node_modules: folder({ 'lib.js': file(80) }), 'report.pdf': file(20) }),
    }));
    const result = await new DiskScanner(fs).scan('root', { maxNavigationDepth: 3, analysis: { largeFileThresholdBytes: 50 } });
    const project = result.directoryAggregations.find((item) => item.path === 'root\\Project');
    expect(result.analysis).toMatchObject({ files: 2, logicalBytes: 100, completeness: 'COMPLETE' });
    expect(project?.analysis?.categories.find((item) => item.category === 'DEVELOPMENT')).toMatchObject({ logicalBytes: 80, files: 1 });
    expect(project?.analysis?.largeFiles[0]).toMatchObject({ name: 'lib.js', logicalBytes: 80 });
  });

  it('prioritizes shallow navigation data when the aggregation budget is full', async () => {
    const fs = new MemoryFileSystem(folder({ a: folder({ b: folder({ c: file(1) }) }) }));
    const result = await new DiskScanner(fs).scan('root', {
      maxNavigationDepth: 5,
      maxAggregations: 2,
    });
    expect(result.directoryAggregations.map((entry) => entry.path).sort()).toEqual([
      'root', 'root\\a',
    ]);
  });
});
