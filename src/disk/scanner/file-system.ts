import { promises as fs } from 'node:fs';

export interface DirectoryEntry {
  name: string;
  isDirectory(): boolean;
  isFile(): boolean;
  isSymbolicLink(): boolean;
}

export interface FileStat {
  size: number;
}

export interface ScannerFileSystem {
  readDirectory(path: string): Promise<DirectoryEntry[]>;
  stat(path: string): Promise<FileStat>;
  realPath(path: string): Promise<string>;
}

export const nodeScannerFileSystem: ScannerFileSystem = {
  readDirectory: (path) => fs.readdir(path, { withFileTypes: true }),
  stat: (path) => fs.stat(path),
  realPath: (path) => fs.realpath(path),
};
