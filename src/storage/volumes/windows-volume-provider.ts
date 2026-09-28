import { execFile } from 'node:child_process';
import { statfs } from 'node:fs/promises';
import type { KnownOrUnknown, VolumeInfo } from '../../shared/contracts.js';

export interface CommandRunner {
  run(command: string, args: readonly string[]): Promise<string>;
}

const nodeCommandRunner: CommandRunner = {
  run(command, args) {
    return new Promise((resolve, reject) => {
      execFile(
        command,
        [...args],
        { encoding: 'utf8', windowsHide: true, timeout: 10_000, maxBuffer: 1024 * 1024 },
        (error, stdout) => error ? reject(error) : resolve(stdout),
      );
    });
  },
};

interface WindowsLogicalDisk {
  DeviceID?: string | null;
  VolumeName?: string | null;
  FileSystem?: string | null;
  Size?: number | string | null;
  FreeSpace?: number | string | null;
  DriveType?: number | string | null;
}

function byteValue(value: number | string | null | undefined): KnownOrUnknown {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 'unknown';
}

function toVolume(disk: WindowsLogicalDisk): VolumeInfo | null {
  if (!disk.DeviceID) return null;
  const driveType = Number(disk.DriveType);
  if (driveType !== 2 && driveType !== 3) return null;
  const capacityBytes = byteValue(disk.Size);
  const freeBytes = byteValue(disk.FreeSpace);
  const usedBytes = capacityBytes !== 'unknown' && freeBytes !== 'unknown'
    ? Math.max(0, capacityBytes - freeBytes)
    : 'unknown';
  const mountPoint = `${disk.DeviceID}\\`;

  return {
    id: `windows-volume:${disk.DeviceID.toUpperCase()}`,
    displayName: disk.VolumeName ? `${disk.DeviceID} ${disk.VolumeName}` : disk.DeviceID,
    kind: driveType === 2 ? 'REMOVABLE' : 'VOLUME',
    medium: 'UNKNOWN',
    location: mountPoint,
    availability: 'AVAILABLE',
    mountPoint,
    filesystem: disk.FileSystem || 'unknown',
    metrics: {
      capacityBytes,
      usedBytes,
      freeBytes,
      analyzedBytes: 0,
      reclaimableBytes: 'unknown',
    },
  };
}

export class WindowsVolumeProvider {
  constructor(private readonly runner: CommandRunner = nodeCommandRunner) {}

  async list(): Promise<VolumeInfo[]> {
    const command = [
      '[System.IO.DriveInfo]::GetDrives()',
      "Where-Object { $_.IsReady -and ($_.DriveType -eq [System.IO.DriveType]::Fixed -or $_.DriveType -eq [System.IO.DriveType]::Removable) }",
      "ForEach-Object { [PSCustomObject]@{ DeviceID = $_.Name.TrimEnd('\\'); VolumeName = $_.VolumeLabel; FileSystem = $_.DriveFormat; Size = $_.TotalSize; FreeSpace = $_.AvailableFreeSpace; DriveType = $(if ($_.DriveType -eq [System.IO.DriveType]::Removable) { 2 } else { 3 }) } }",
      'ConvertTo-Json -Compress',
    ].join(' | ');

    try {
      const output = await this.runner.run('powershell.exe', [
        '-NoLogo', '-NoProfile', '-NonInteractive', '-Command', command,
      ]);
      if (!output.trim()) return [];
      const parsed = JSON.parse(output) as WindowsLogicalDisk | WindowsLogicalDisk[];
      return (Array.isArray(parsed) ? parsed : [parsed])
        .map(toVolume)
        .filter((volume): volume is VolumeInfo => volume !== null)
        .sort((left, right) => left.mountPoint.localeCompare(right.mountPoint));
    } catch {
      return this.fallbackSystemVolume();
    }
  }

  private async fallbackSystemVolume(): Promise<VolumeInfo[]> {
    const systemDrive = process.env.SystemDrive;
    if (!systemDrive) return [];
    const mountPoint = `${systemDrive}\\`;
    try {
      const info = await statfs(mountPoint, { bigint: false });
      const capacityBytes = info.blocks * info.bsize;
      const freeBytes = info.bavail * info.bsize;
      return [{
        id: `windows-volume:${systemDrive.toUpperCase()}`,
        displayName: systemDrive,
        kind: 'VOLUME',
        medium: 'UNKNOWN',
        location: mountPoint,
        availability: 'AVAILABLE',
        mountPoint,
        filesystem: 'unknown',
        metrics: {
          capacityBytes,
          usedBytes: Math.max(0, capacityBytes - freeBytes),
          freeBytes,
          analyzedBytes: 0,
          reclaimableBytes: 'unknown',
        },
      }];
    } catch {
      return [];
    }
  }
}
