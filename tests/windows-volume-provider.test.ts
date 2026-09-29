import { describe, expect, it, vi } from 'vitest';
import { WindowsVolumeProvider, type CommandRunner } from '../src/storage/volumes/windows-volume-provider';

describe('WindowsVolumeProvider', () => {
  it('enumerates fixed and removable volumes with capacity, used, and free bytes', async () => {
    const runner: CommandRunner = {
      run: vi.fn().mockResolvedValue(JSON.stringify([
        { DeviceID: 'C:', VolumeName: 'System', FileSystem: 'NTFS', Size: '1000', FreeSpace: '250', DriveType: 3 },
        { DeviceID: 'E:', VolumeName: 'USB', FileSystem: 'exFAT', Size: '500', FreeSpace: '300', DriveType: 2 },
      ])),
    };
    const volumes = await new WindowsVolumeProvider(runner).list();
    expect(volumes).toHaveLength(2);
    expect(volumes[0]).toMatchObject({
      mountPoint: 'C:\\', filesystem: 'NTFS', kind: 'VOLUME', medium: 'UNKNOWN',
      metrics: { capacityBytes: 1_000, usedBytes: 750, freeBytes: 250, analyzedBytes: 0 },
    });
    expect(volumes[1]).toMatchObject({ mountPoint: 'E:\\', kind: 'REMOVABLE' });
  });

  it('does not infer SSD or HDD from a logical drive', async () => {
    const runner: CommandRunner = {
      run: vi.fn().mockResolvedValue(JSON.stringify({
        DeviceID: 'D:', FileSystem: 'NTFS', Size: 100, FreeSpace: 10, DriveType: 3,
      })),
    };
    const [volume] = await new WindowsVolumeProvider(runner).list();
    expect(volume.medium).toBe('UNKNOWN');
  });

  it('filters unsupported network and optical drives', async () => {
    const runner: CommandRunner = {
      run: vi.fn().mockResolvedValue(JSON.stringify([
        { DeviceID: 'N:', DriveType: 4, Size: 100, FreeSpace: 50 },
        { DeviceID: 'O:', DriveType: 5, Size: 100, FreeSpace: 50 },
      ])),
    };
    expect(await new WindowsVolumeProvider(runner).list()).toEqual([]);
  });

  it('invokes only the read-only DriveInfo inventory command', async () => {
    const run = vi.fn().mockResolvedValue('[]');
    await new WindowsVolumeProvider({ run }).list();
    expect(run).toHaveBeenCalledOnce();
    const [command, args] = run.mock.calls[0] as [string, string[]];
    expect(command).toBe('powershell.exe');
    const script = args.at(-1) ?? '';
    expect(script).toContain('[System.IO.DriveInfo]::GetDrives()');
    expect(script).toContain('ConvertTo-Json');
    expect(script).not.toMatch(/netsh|NetAdapter|PnpDevice|Service|powercfg|reg(?:\.exe)?\s+(?:add|delete)|Set-ItemProperty/i);
  });
});
