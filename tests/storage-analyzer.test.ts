import { describe, expect, it } from 'vitest';
import { classifyFile, extensionRegistry, normalizedExtension } from '../src/storage/analysis/classification-engine';
import { StorageAnalyzer } from '../src/storage/analysis/storage-analyzer';
import type { StorageCategory } from '../src/shared/contracts';

describe('Classification Engine', () => {
  const cases: Array<[string, StorageCategory]> = [
    ['report.pdf', 'DOCUMENTS'], ['photo.HEIC', 'IMAGES'], ['movie.mkv', 'VIDEOS'],
    ['song.flac', 'AUDIO'], ['backup.7z', 'ARCHIVES'], ['setup.msi', 'INSTALLERS'],
    ['tool.exe', 'EXECUTABLES'], ['source.ts', 'DEVELOPMENT'], ['scratch.tmp', 'TEMPORARY'],
    ['disk.vhdx', 'DISK_IMAGES'], ['records.sqlite3', 'DATABASES'], ['shape.dwg', 'OTHER'],
  ];

  it.each(cases)('classifies %s as %s', (fileName, category) => {
    expect(classifyFile(`C:\\Mixed\\${fileName}`).category).toBe(category);
  });

  it('uses a central case-insensitive extension registry', () => {
    expect(extensionRegistry.pdf.category).toBe('DOCUMENTS');
    expect(normalizedExtension('PHOTO.JpG')).toBe('jpg');
    expect(classifyFile('C:\\PHOTO.JpG')).toMatchObject({ category: 'IMAGES', evidence: 'EXTENSION_MATCH', confidence: 'HIGH', ruleOrigin: 'EXTENSION_REGISTRY' });
  });

  it('keeps extensionless and unknown files in Other with explicit evidence', () => {
    expect(classifyFile('C:\\Data\\LICENSE')).toMatchObject({ category: 'OTHER', evidence: 'NO_EXTENSION' });
    expect(classifyFile('C:\\Data\\drawing.dwg')).toMatchObject({ category: 'OTHER', evidence: 'UNKNOWN_EXTENSION' });
  });

  it('uses known development paths before extension rules', () => {
    expect(classifyFile('C:\\Project\\node_modules\\demo.mp4')).toMatchObject({ category: 'DEVELOPMENT', evidence: 'KNOWN_DEVELOPMENT_PATH', context: 'node_modules' });
    expect(classifyFile('C:\\Project\\node_modules\\tmp\\README.md').category).toBe('DEVELOPMENT');
    expect(classifyFile('C:\\Project\\node_modules\\.cache\\artifact.bin').category).toBe('CACHE');
    expect(classifyFile('C:\\Project\\dist\\bundle.js').category).toBe('DEVELOPMENT');
    expect(classifyFile('C:\\Project\\build\\app.dll').category).toBe('DEVELOPMENT');
  });

  it('recognizes cache and temporary context conservatively', () => {
    expect(classifyFile('C:\\Project\\.cache\\image.png')).toMatchObject({ category: 'CACHE', evidence: 'KNOWN_CACHE_PATH' });
    expect(classifyFile('C:\\Project\\.npm-cache\\package.zip').category).toBe('CACHE');
    expect(classifyFile('C:\\Temp\\report.pdf')).toMatchObject({ category: 'TEMPORARY', evidence: 'KNOWN_TEMPORARY_PATH' });
  });
});

describe('StorageAnalyzer', () => {
  it('counts every file in exactly one primary category', () => {
    const analyzer = new StorageAnalyzer('C:\\Mixed');
    analyzer.observeFile('C:\\Mixed\\a.pdf', 10);
    analyzer.observeFile('C:\\Mixed\\b.jpg', 20);
    analyzer.observeFile('C:\\Mixed\\c.unknown', 30);
    const result = analyzer.finalize(true);
    expect(result.files).toBe(3);
    expect(result.categories.reduce((total, category) => total + category.files, 0)).toBe(3);
    expect(result.categories.reduce((total, category) => total + category.logicalBytes, 0)).toBe(60);
  });

  it('ranks extensions independently by bytes and count', () => {
    const analyzer = new StorageAnalyzer('root');
    analyzer.observeFile('root\\large.zip', 100);
    analyzer.observeFile('root\\one.txt', 10);
    analyzer.observeFile('root\\two.txt', 10);
    const result = analyzer.finalize(true);
    expect(result.extensionsByBytes.slice(0, 2).map((item) => item.extension)).toEqual(['zip', 'txt']);
    expect(result.extensionsByCount.slice(0, 2).map((item) => item.extension)).toEqual(['txt', 'zip']);
  });

  it('accounts for files without extensions separately', () => {
    const analyzer = new StorageAnalyzer('root');
    analyzer.observeFile('root\\LICENSE', 12);
    expect(analyzer.finalize(true).extensionsByBytes[0]).toMatchObject({ extension: null, files: 1, logicalBytes: 12 });
  });

  it('supports configurable large-file thresholds and bounded Top-N', () => {
    const analyzer = new StorageAnalyzer('root', { largeFileThresholdBytes: 500, maxLargeFiles: 2 });
    analyzer.observeFile('root\\small.iso', 499);
    analyzer.observeFile('root\\large.iso', 500);
    analyzer.observeFile('root\\larger.vhdx', 1_000);
    analyzer.observeFile('root\\largest.vhdx', 2_000);
    expect(analyzer.finalize(true).largeFiles.map((file) => file.name)).toEqual(['largest.vhdx', 'larger.vhdx']);
  });

  it('ranks the 100 MB, 500 MB, 1 GB, and 5 GB validation boundaries without integer truncation', () => {
    const MiB = 1024 ** 2;
    const GiB = 1024 ** 3;
    const analyzer = new StorageAnalyzer('root', { largeFileThresholdBytes: 100 * MiB, maxLargeFiles: 10 });
    analyzer.observeFile('root\\below.iso', 100 * MiB - 1);
    analyzer.observeFile('root\\at-100mb.iso', 100 * MiB);
    analyzer.observeFile('root\\at-500mb.iso', 500 * MiB);
    analyzer.observeFile('root\\at-1gb.vhdx', GiB);
    analyzer.observeFile('root\\at-5gb.vhdx', 5 * GiB);
    expect(analyzer.finalize(true).largeFiles.map(({ name, path, logicalBytes, category }) => ({ name, path, logicalBytes, category }))).toEqual([
      { name: 'at-5gb.vhdx', path: 'root\\at-5gb.vhdx', logicalBytes: 5 * GiB, category: 'DISK_IMAGES' },
      { name: 'at-1gb.vhdx', path: 'root\\at-1gb.vhdx', logicalBytes: GiB, category: 'DISK_IMAGES' },
      { name: 'at-500mb.iso', path: 'root\\at-500mb.iso', logicalBytes: 500 * MiB, category: 'DISK_IMAGES' },
      { name: 'at-100mb.iso', path: 'root\\at-100mb.iso', logicalBytes: 100 * MiB, category: 'DISK_IMAGES' },
    ]);
  });

  it('calculates category percentages only for complete analysis', () => {
    const analyzer = new StorageAnalyzer('root');
    analyzer.observeFile('root\\document.pdf', 25);
    analyzer.observeFile('root\\movie.mp4', 75);
    expect(analyzer.finalize(true).categories.find((item) => item.category === 'VIDEOS')?.percentage).toBe(75);
    expect(analyzer.finalize(false).categories.every((item) => item.percentage === 'unknown')).toBe(true);
  });

  it('keeps Other visible with its largest files and unknown extensions', () => {
    const analyzer = new StorageAnalyzer('root');
    analyzer.observeFile('root\\drawing.dwg', 50);
    const other = analyzer.finalize(true).categories.find((item) => item.category === 'OTHER');
    expect(other).toMatchObject({ logicalBytes: 50, files: 1 });
    expect(other?.largestFiles[0].extension).toBe('dwg');
  });

  it('aggregates development contexts without calling them reclaimable', () => {
    const analyzer = new StorageAnalyzer('root');
    analyzer.observeFile('root\\node_modules\\lib.js', 60);
    analyzer.observeFile('root\\dist\\app.js', 40);
    const result = analyzer.finalize(true);
    expect(result.developmentContexts).toEqual([
      { context: 'node_modules', logicalBytes: 60, files: 1 },
      { context: 'build/dist', logicalBytes: 40, files: 1 },
    ]);
    expect(JSON.stringify(result)).not.toMatch(/reclaim|delete|lixo|exclusão/i);
  });

  it('captures low-cost dates as informative metadata', () => {
    const analyzer = new StorageAnalyzer('root', { largeFileThresholdBytes: 0 });
    analyzer.observeFile('root\\data.db', 10, { modifiedAt: new Date('2026-01-02T03:04:05Z'), createdAt: new Date('2025-01-01T00:00:00Z') });
    expect(analyzer.finalize(true).largeFiles[0]).toMatchObject({ modifiedAt: '2026-01-02T03:04:05.000Z', createdAt: '2025-01-01T00:00:00.000Z' });
  });
});
