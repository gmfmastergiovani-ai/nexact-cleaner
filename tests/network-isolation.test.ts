import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

async function sourceFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const itemPath = path.join(root, entry.name);
    if (entry.isDirectory()) return sourceFiles(itemPath);
    return /\.(?:ts|tsx|cts|mjs)$/.test(entry.name) ? [itemPath] : [];
  }));
  return nested.flat();
}

describe('network isolation guardrail', () => {
  it('contains no command capable of managing adapters, WLAN, network services, power, drivers, or network Registry state', async () => {
    const files = [...await sourceFiles(path.join(process.cwd(), 'src')), ...await sourceFiles(path.join(process.cwd(), 'scripts'))];
    const forbidden = /\b(?:netsh|Get-NetAdapter|Disable-NetAdapter|Enable-NetAdapter|Restart-NetAdapter|Set-NetAdapter|Get-NetAdapterPowerManagement|Set-NetAdapterPowerManagement|Disable-PnpDevice|Enable-PnpDevice|pnputil|devcon|powercfg|netcfg|Restart-Service|Stop-Service|Start-Service|Set-Service|WlanSvc|NlaSvc|Winsock)\b|\breg(?:\.exe)?\s+(?:add|delete)\b|Set-ItemProperty.*(?:Network|Ndis|Wlan)/i;
    const violations: string[] = [];
    for (const file of files) {
      const source = await readFile(file, 'utf8');
      if (forbidden.test(source)) violations.push(path.relative(process.cwd(), file));
    }
    expect(violations).toEqual([]);
  });

  it('keeps production subprocess execution isolated to the two read-only Windows metadata providers', async () => {
    const files = await sourceFiles(path.join(process.cwd(), 'src'));
    const subprocessFiles: string[] = [];
    for (const file of files) {
      const source = await readFile(file, 'utf8');
      if (/node:child_process|\bexecFile\s*\(|\bspawn\s*\(/.test(source)) subprocessFiles.push(path.relative(process.cwd(), file).replaceAll('\\', '/'));
    }
    expect(subprocessFiles).toEqual([
      'src/storage/inspection/windows-metadata-provider.ts',
      'src/storage/volumes/windows-volume-provider.ts',
    ]);
    const inspectorProvider = await readFile(path.join(process.cwd(), 'src/storage/inspection/windows-metadata-provider.ts'), 'utf8');
    expect(inspectorProvider).toMatch(/-NoProfile/);
    expect(inspectorProvider).toMatch(/Get-Item -LiteralPath/);
    expect(inspectorProvider).toMatch(/Get-AuthenticodeSignature -LiteralPath/);
    expect(inspectorProvider).toMatch(/timeout: 15_000/);
    expect(inspectorProvider).not.toMatch(/shell\s*:/);
  });

  it('keeps the Disk scanner metadata-only and independent from networking and subprocess APIs', async () => {
    const scanner = await readFile(path.join(process.cwd(), 'src/disk/scanner/disk-scanner.ts'), 'utf8');
    const fileSystem = await readFile(path.join(process.cwd(), 'src/disk/scanner/file-system.ts'), 'utf8');
    expect(scanner + fileSystem).not.toMatch(/node:child_process|powershell|netsh|Win32_NetworkAdapter|fetch\(|WebSocket|node:http|node:https/i);
    expect(fileSystem).toMatch(/lstat reads metadata only/);
    expect(fileSystem).not.toMatch(/readFile|createReadStream|open\(/);
  });
});
