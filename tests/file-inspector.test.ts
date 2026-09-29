import { describe, expect, it, vi } from 'vitest';
import type { SignatureStatus } from '../src/shared/contracts';
import { FileInspector } from '../src/storage/inspection/file-inspector';
import { resolveApplicationContext, resolveKnownLocations } from '../src/storage/inspection/known-locations';
import type { ExecutableMetadataProvider, PlatformFileMetadata } from '../src/storage/inspection/windows-metadata-provider';

const platformMetadata = (overrides: Partial<PlatformFileMetadata> = {}): PlatformFileMetadata => ({
  attributes: ['Archive'], productName: 'Demo Product', companyName: 'Demo Company', description: 'Demo executable',
  fileVersion: '1.2.3', productVersion: '1.2.3.4', copyright: 'Copyright Demo', signatureStatus: 'VALID_SIGNED',
  signer: 'CN=Demo Company', metadataMs: 7, signatureMs: 11, ...overrides,
});

const provider = (metadata = platformMetadata()) => ({ inspect: vi.fn().mockResolvedValue(metadata) }) satisfies ExecutableMetadataProvider;
const localStat = vi.fn().mockResolvedValue({ size: 42, birthtime: new Date('2026-01-01T00:00:00Z'), mtime: new Date('2026-01-02T00:00:00Z') });

describe('known File Inspector locations', () => {
  it.each([
    ['C:\\$Recycle.Bin\\S-1-5-21\\archive.zip', 'RECYCLE_BIN'],
    ['C:\\Windows\\System32\\kernel32.dll', 'SYSTEM32'],
    ['C:\\Program Files\\Demo\\demo.exe', 'PROGRAM_FILES'],
    ['C:\\Program Files (x86)\\Demo\\demo.exe', 'PROGRAM_FILES_X86'],
    ['C:\\ProgramData\\Demo\\cache.bin', 'PROGRAM_DATA'],
    ['C:\\Users\\Ana\\Desktop\\note.txt', 'DESKTOP'],
    ['C:\\Users\\Ana\\Documents\\note.txt', 'DOCUMENTS'],
    ['C:\\Users\\Ana\\Downloads\\setup.exe', 'DOWNLOADS'],
    ['C:\\Users\\Ana\\AppData\\Local\\Temp\\a.tmp', 'USER_TEMP'],
    ['C:\\Users\\Ana\\AppData\\Roaming\\Demo\\a.db', 'APPDATA_ROAMING'],
    ['C:\\Users\\Ana\\AppData\\Local\\Google\\Chrome\\User Data\\Cache\\a', 'APPLICATION_DATA'],
    ['C:\\Users\\Ana\\AppData\\Local\\Android\\Sdk\\system-images\\system.img', 'ANDROID_SDK'],
    ['C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\ram.img', 'ANDROID_AVD'],
    ['C:\\Users\\Ana\\AppData\\Local\\Packages\\CanonicalGroupLimited.Ubuntu\\LocalState\\ext4.vhdx', 'WSL'],
    ['C:\\work\\app\\node_modules\\pkg\\index.js', 'NODE_DEPENDENCY'],
    ['C:\\Users\\Ana\\.npm\\_cacache\\x', 'PACKAGE_CACHE'],
  ])('classifies %s as %s', (filePath, expected) => {
    expect(resolveKnownLocations(filePath).primary).toBe(expected);
  });

  it('keeps application identification separate from extension association', () => {
    const chrome = resolveApplicationContext('C:\\Users\\Ana\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Cache\\data_0');
    expect(chrome).not.toBe('unknown');
    if (chrome !== 'unknown') {
      expect(chrome.name).toBe('Google Chrome');
      expect(chrome.evidence[0].code).toBe('KNOWN_APPLICATION_PATH');
      expect(chrome.confidence).toBe('HIGH');
    }
  });
});

describe('FileInspector', () => {
  it('separates facts, inferences, evidence and confidence for executable metadata', async () => {
    const metadataProvider = provider();
    const inspector = new FileInspector({ metadataProvider, statFile: localStat as never });
    const result = await inspector.inspect({ path: 'C:\\Program Files\\Demo\\demo.exe', known: { logicalBytes: 900, category: 'EXECUTABLES', classificationEvidence: 'EXTENSION_MATCH', classificationConfidence: 'HIGH', storageTarget: 'C:\\' } });
    expect(result.identity).toEqual({ name: 'demo.exe', fullPath: 'C:\\Program Files\\Demo\\demo.exe', extension: 'exe' });
    expect(result.metadata.logicalSize).toBe(900);
    expect(result.metadata.productName).toBe('Demo Product');
    expect(result.metadata.digitalSignature).toBe('VALID_SIGNED');
    expect(result.metadata.publisher).toBe('CN=Demo Company');
    expect(result.evidence.map((item) => item.type)).toEqual(expect.arrayContaining(['FILE_METADATA', 'VERSION_RESOURCE', 'DIGITAL_SIGNATURE', 'STORAGE_CLASSIFICATION']));
    expect(result.protection.state).toBe('PROTECTED');
    expect(result.recommendation).toBe('NOT_PROVIDED');
    expect(metadataProvider.inspect).toHaveBeenCalledWith(result.identity.fullPath, true);
  });

  it.each<[SignatureStatus, SignatureStatus]>([
    ['VALID_SIGNED', 'VALID_SIGNED'], ['SIGNED_INVALID_OR_UNTRUSTED', 'SIGNED_INVALID_OR_UNTRUSTED'],
    ['UNSIGNED', 'UNSIGNED'], ['UNKNOWN', 'UNKNOWN'],
  ])('preserves Windows signature state %s', async (source, expected) => {
    const inspector = new FileInspector({ metadataProvider: provider(platformMetadata({ signatureStatus: source })), statFile: localStat as never });
    expect((await inspector.inspect({ path: 'C:\\Demo\\tool.dll' })).metadata.digitalSignature).toBe(expected);
  });

  it('does not access or hydrate a cloud-only file', async () => {
    const statFile = vi.fn();
    const metadataProvider = provider();
    const result = await new FileInspector({ metadataProvider, statFile: statFile as never }).inspect({
      path: 'C:\\Users\\Ana\\OneDrive\\archive.zip',
      known: { logicalBytes: 5_000, availability: 'CLOUD_ONLY', category: 'ARCHIVES' },
    });
    expect(statFile).not.toHaveBeenCalled();
    expect(metadataProvider.inspect).not.toHaveBeenCalled();
    expect(result.metadata.cloudLocalState).toBe('CLOUD_ONLY');
    expect(result.metadata.createdAt).toBe('unknown');
    expect(result.protection.reasons.join(' ')).toMatch(/evitar hidratação/i);
  });

  it('keeps unavailable facts explicitly unknown for an unrecognized file', async () => {
    const unavailableStat = vi.fn().mockRejectedValue(Object.assign(new Error('missing'), { code: 'ENOENT' }));
    const result = await new FileInspector({ metadataProvider: provider(), statFile: unavailableStat as never }).inspect({ path: 'C:\\mystery\\opaque' });
    expect(result.context.primary).toBe('UNKNOWN');
    expect(result.application).toBe('unknown');
    expect(result.metadata.logicalSize).toBe('unknown');
    expect(result.metadata.associatedApplication).toBe('unknown');
    expect(result.confidence).toBe('UNKNOWN');
    expect(result.unknowns).toEqual(expect.arrayContaining(['logicalSize', 'application']));
    expect(result.protection.state).toBe('READ_ONLY_INSPECTION');
  });

  it.each([
    ['C:\\Users\\Ana\\AppData\\Local\\Packages\\CanonicalGroupLimited.Ubuntu\\LocalState\\ext4.vhdx', 'WSL_EXT4_PATTERN', 'HIGH'],
    ['C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\system.img', 'ANDROID_IMAGE_PATTERN', 'HIGH'],
    ['C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\ram.img', 'ANDROID_IMAGE_PATTERN', 'HIGH'],
    ['C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\userdata-qemu.img.qcow2', 'ANDROID_IMAGE_PATTERN', 'HIGH'],
    ['C:\\Downloads\\android-ndk-r27b-windows.zip', 'ANDROID_NDK_ARCHIVE', 'LOW'],
    ['C:\\models\\weights.bin', 'GENERIC_MODEL_WEIGHTS_NAME', 'LOW'],
    ['C:\\Users\\Ana\\AppData\\Local\\CapCut\\User Data\\Cache\\bytebench\\CC_win_2_swencode.yuv', 'CAPCUT_SWENCODE_PATTERN', 'HIGH'],
    ['C:\\$Recycle.Bin\\S-1\\DaVinci_Resolve_20.exe', 'LOCATION_RECYCLE_BIN', 'MEDIUM'],
    ['C:\\Users\\Ana\\AppData\\Local\\SketchUp\\Cache\\SketchUp-2026.exe', 'KNOWN_APPLICATION_PATH', 'MEDIUM'],
    ['C:\\$Recycle.Bin\\S-1\\archive.zip', 'LOCATION_RECYCLE_BIN', 'LOW'],
  ])('explains real case %s', async (filePath, expectedCode, confidence) => {
    const result = await new FileInspector({ metadataProvider: provider(platformMetadata({ productName: 'unknown', description: 'unknown', fileVersion: 'unknown', productVersion: 'unknown', companyName: 'unknown', signer: 'unknown', signatureStatus: 'UNSIGNED' })), statFile: localStat as never }).inspect({ path: filePath });
    expect(result.evidence.map((item) => item.code)).toContain(expectedCode);
    expect(result.confidence).toBe(confidence);
    expect(result.recommendation).toBe('NOT_PROVIDED');
  });
});
