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

  async readDirectory(itemPath: string): Promise<DirectoryEntry[]> {
    if (this.denied.has(itemPath)) throw error('EACCES', 'Access denied');
    const node = this.find(itemPath);
    if (node.type !== 'folder') throw error('ENOTDIR');
    return Object.entries(node.children).map(([name, child]) => ({
      name,
      isDirectory: () => child.type === 'folder',
      isFile: () => child.type === 'file',
      isSymbolicLink: () => false,
    }));
  }

  async stat(itemPath: string) {
    if (this.disappearing.has(itemPath)) throw error('ENOENT', 'Removed during scan');
    const node = this.find(itemPath);
    if (node.type !== 'file') throw error('EISDIR');
    return { size: node.size };
  }

  async realPath(itemPath: string) {
    return this.aliases.get(itemPath) ?? itemPath;
  }
}

describe('DiskScanner', () => {
  it('scans an empty folder', async () => {
    const result = await new DiskScanner(new MemoryFileSystem(folder())).scan('root');
    expect(result.metrics).toMatchObject({ files: 0, folders: 0, logicalBytes: 0, errors: 0 });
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
  });

  it('tolerates an item removed during analysis', async () => {
    const fs = new MemoryFileSystem(folder({ stable: file(30), fleeting: file(70) }));
    fs.disappearing.add('root\\fleeting');
    const result = await new DiskScanner(fs).scan('root');
    expect(result.metrics).toMatchObject({ files: 1, logicalBytes: 30, errors: 0 });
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
    const fs = new MemoryFileSystem(folder({ a: file(1), b: file(2), c: file(3) }));
    const controller = new AbortController();
    const result = await new DiskScanner(fs).scan('root', {
      signal: controller.signal,
      progressEvery: 1,
      onProgress: () => controller.abort(),
    });
    expect(result.cancelled).toBe(true);
    expect(result.metrics.files).toBe(1);
  });
});
