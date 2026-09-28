import { promises as fs } from 'node:fs';
import type { StorageAvailability } from '../../shared/contracts.js';

export interface DirectoryEntry {
  name: string;
  isDirectory(): boolean;
  isFile(): boolean;
  isSymbolicLink(): boolean;
  isReparsePoint(): boolean;
}

export interface FileStat {
  size: number;
  occupiedBytes: number | 'unknown';
  availability: StorageAvailability;
  modifiedAt?: Date;
  createdAt?: Date;
}

export interface ScannerFileSystem {
  openDirectory(path: string): AsyncIterable<DirectoryEntry>;
  stat(path: string): Promise<FileStat>;
  realPath(path: string): Promise<string>;
}

export const nodeScannerFileSystem: ScannerFileSystem = {
  async *openDirectory(path) {
    const directory = await fs.opendir(path);
    for await (const entry of directory) {
      yield {
        name: entry.name,
        isDirectory: () => entry.isDirectory(),
        isFile: () => entry.isFile(),
        isSymbolicLink: () => entry.isSymbolicLink(),
        // Node exposes symbolic links/junctions, but not every Windows reparse tag.
        isReparsePoint: () => entry.isSymbolicLink(),
      };
    }
  },
  async stat(path) {
    // lstat reads metadata only. It never opens file content and therefore does
    // not deliberately hydrate Files On-Demand placeholders.
    const value = await fs.lstat(path);
    return {
      size: value.size,
      occupiedBytes: 'unknown',
      availability: 'UNKNOWN',
      modifiedAt: value.mtime,
      createdAt: value.birthtime,
    };
  },
  realPath: (path) => fs.realpath(path),
};
