import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { FileInspection, TherapyRule } from '../src/shared/contracts';
import { FileInspector } from '../src/storage/inspection/file-inspector';
import type { ExecutableMetadataProvider } from '../src/storage/inspection/windows-metadata-provider';
import { RecognitionEngine } from '../src/storage/recognition/recognition-engine';
import { PrognosisTherapyEngine } from '../src/storage/therapy/prognosis-therapy-engine';
import { therapyRegistry, validateTherapyRegistry } from '../src/storage/therapy/therapy-registry';
import { officialKnowledgeLibrary } from '../src/storage/official-knowledge/official-knowledge-library';

const metadataProvider: ExecutableMetadataProvider = {
  inspect: vi.fn().mockResolvedValue({ attributes: ['Archive'], productName: 'unknown', companyName: 'unknown', description: 'unknown', fileVersion: 'unknown', productVersion: 'unknown', copyright: 'unknown', signatureStatus: 'NOT_APPLICABLE', signer: 'unknown', metadataMs: 0, signatureMs: 0 }),
};
const statFile = vi.fn().mockResolvedValue({ size: 2_000_000_000, birthtime: new Date('2026-01-01T00:00:00Z'), mtime: new Date('2026-01-02T00:00:00Z') });
const inspector = new FileInspector({ metadataProvider, statFile: statFile as never });
const recognitionEngine = new RecognitionEngine();
const therapyEngine = new PrognosisTherapyEngine();

async function inspectAndRecognize(filePath: string, category?: 'DISK_IMAGES' | 'ARCHIVES' | 'INSTALLERS'): Promise<FileInspection> {
  const inspection = await inspector.inspect({ path: filePath, known: category ? { category } : {} });
  return { ...inspection, recognition: recognitionEngine.recognize(inspection) };
}

describe('independent versioned Therapy Registry', () => {
  it('contains one guidance rule for every initial Knowledge ID', () => {
    expect(therapyRegistry.map((rule) => rule.knowledgeId)).toEqual([
      'WSL_EXT4_VHDX', 'CHROME_ON_DEVICE_MODEL_WEIGHTS', 'ANDROID_SYSTEM_IMAGE', 'WINDOWS_RECYCLE_BIN_ITEM',
      'ANDROID_AVD_SNAPSHOT_RAM', 'ANDROID_AVD_USERDATA', 'INSTALLSHIELD_INSTALLATION_CACHE',
      'CAPCUT_BYTEBENCH_CACHE', 'ANDROID_NDK_ARCHIVE', 'DAVINCI_RESOLVE_INSTALLER',
    ]);
    expect(therapyRegistry.every((rule) => rule.version === 1)).toBe(true);
    expect(validateTherapyRegistry()).toEqual([]);
  });

  it('rejects duplicate, direct execution and allowlist expansion', () => {
    const base = therapyRegistry[0];
    const invalid: TherapyRule = { ...base, version: 0, minimumRecognitionEvidence: 0, therapy: { ...base.therapy, preferredMethod: 'DELETE_FILE', automationEligibility: 'ALREADY_ALLOWLISTED' } };
    expect(validateTherapyRegistry([base, base, invalid])).toEqual(expect.arrayContaining([
      'Duplicate therapy rule therapy.wsl-ext4-vhdx@1', 'Invalid version for therapy.wsl-ext4-vhdx',
      'Invalid evidence requirement for therapy.wsl-ext4-vhdx', 'NCL-08C cannot add allowlisted automation: therapy.wsl-ext4-vhdx',
      'NCL-08C cannot recommend direct execution: therapy.wsl-ext4-vhdx',
    ]));
  });
});

describe('prognosis and therapy for every Knowledge ID', () => {
  it.each([
    ['C:\\Users\\Ana\\AppData\\Local\\Packages\\Ubuntu\\LocalState\\ext4.vhdx', 'DISK_IMAGES', 'CRITICAL', 'DO_NOT_DELETE_DIRECTLY', 'WSL_MANAGEMENT', 'DIRECT_DELETE_DANGEROUS', 'ENVIRONMENT_LOSS_POSSIBLE'],
    ['C:\\Users\\Ana\\AppData\\Local\\Google\\Chrome\\User Data\\OptGuideOnDeviceModel\\v1\\weights.bin', undefined, 'MODERATE', 'REVIEW', 'APPLICATION_SETTINGS', 'DIRECT_DELETE_UNKNOWN', 'RECREATABLE_WITH_TOOL'],
    ['C:\\Users\\Ana\\AppData\\Local\\Android\\Sdk\\system-images\\android-35\\x86_64\\system.img', 'DISK_IMAGES', 'HIGH', 'REMOVE_VIA_SYSTEM_TOOL', 'SDK_MANAGER', 'DIRECT_DELETE_NOT_RECOMMENDED', 'REINSTALLABLE'],
    ['C:\\$Recycle.Bin\\S-1-5-21\\archive.zip', 'ARCHIVES', 'MODERATE', 'REVIEW', 'RECYCLE_BIN', 'DIRECT_DELETE_NOT_RECOMMENDED', 'RECOVERABLE_FROM_RECYCLE_BIN'],
    ['C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\snapshots\\boot\\ram.img', 'DISK_IMAGES', 'MODERATE', 'REMOVE_VIA_APPLICATION', 'AVD_MANAGER', 'DIRECT_DELETE_NOT_RECOMMENDED', 'RECREATABLE_WITH_TOOL'],
    ['C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\userdata-qemu.img.qcow2', 'DISK_IMAGES', 'HIGH', 'DO_NOT_DELETE_DIRECTLY', 'AVD_MANAGER', 'DIRECT_DELETE_DANGEROUS', 'USER_DATA_LOSS_POSSIBLE'],
    ['C:\\Program Files (x86)\\InstallShield Installation Information\\{GUID}\\SketchUp-setup.exe', 'INSTALLERS', 'HIGH', 'KEEP', 'UNINSTALLER', 'DIRECT_DELETE_NOT_RECOMMENDED', 'REINSTALLABLE'],
    ['C:\\Users\\Ana\\AppData\\Local\\CapCut\\User Data\\Cache\\bytebench\\CC_win_2_swencode.yuv', undefined, 'LOW', 'REMOVE_VIA_APPLICATION', 'APPLICATION_SETTINGS', 'DIRECT_DELETE_NOT_RECOMMENDED', 'EASILY_RECREATABLE'],
    ['C:\\Users\\Ana\\Downloads\\android-ndk-r27b-windows.zip', 'ARCHIVES', 'LOW', 'REVIEW', 'MANUAL_REVIEW', 'DIRECT_DELETE_ACCEPTABLE', 'REINSTALLABLE'],
    ['C:\\$Recycle.Bin\\S-1-5-21\\DaVinci_Resolve_20.exe', 'INSTALLERS', 'MODERATE', 'REVIEW', 'RECYCLE_BIN', 'DIRECT_DELETE_NOT_RECOMMENDED', 'RECOVERABLE_FROM_RECYCLE_BIN'],
  ] as const)('guides %s without executing', async (filePath, category, impact, recommendation, method, directDelete, recoverability) => {
    const result = therapyEngine.evaluate(await inspectAndRecognize(filePath, category));
    expect(result.prognosis.impactLevel).toBe(impact);
    expect(result.prognosis.recoverability).toContain(recoverability);
    expect(result.therapy.recommendation).toBe(recommendation);
    expect(result.therapy.preferredMethod).toBe(method);
    expect(result.therapy.directDeleteSafety).toBe(directDelete);
    expect(result.therapy.automationEligibility).toBe('GUIDANCE_ONLY');
    expect(result.therapy.evidence.map((item) => item.type)).toEqual(expect.arrayContaining(['RECOGNITION_EVIDENCE', 'THERAPY_RULE', 'RULE_VERSION', 'CONTEXT', 'CONFIDENCE']));
    expect(result.therapy.expectedBenefit.kind).toBe('SPACE_INVOLVED');
    expect(result.therapy.expectedBenefit.description).toMatch(/não representa espaço recuperável/i);
    expect(result.execution).toBe('NOT_EXECUTED');
  });
});

describe('context overrides and human intent', () => {
  it('changes DaVinci method in Recycle Bin without confusing installer and installed app', async () => {
    const recycle = therapyEngine.evaluate(await inspectAndRecognize('C:\\$Recycle.Bin\\S-1\\DaVinci_Resolve_20.exe', 'INSTALLERS'));
    const downloads = therapyEngine.evaluate(await inspectAndRecognize('C:\\Users\\Ana\\Downloads\\DaVinci_Resolve_20.exe', 'INSTALLERS'));
    expect(recycle.therapy.preferredMethod).toBe('RECYCLE_BIN');
    expect(recycle.therapy.alternatives).toContain('EMPTY_RECYCLE_BIN');
    expect(downloads.therapy.preferredMethod).toBe('MANUAL_REVIEW');
    expect(downloads.therapy.directDeleteSafety).toBe('DIRECT_DELETE_UNKNOWN');
  });

  it('only marks direct deletion acceptable for the recognized NDK package in Downloads', async () => {
    const downloads = therapyEngine.evaluate(await inspectAndRecognize('C:\\Users\\Ana\\Downloads\\android-ndk-r27b-windows.zip', 'ARCHIVES'));
    const backup = therapyEngine.evaluate(await inspectAndRecognize('C:\\Users\\Ana\\Backups\\android-ndk-r27b-windows.zip', 'ARCHIVES'));
    expect(downloads.therapy.directDeleteSafety).toBe('DIRECT_DELETE_ACCEPTABLE');
    expect(backup.therapy.directDeleteSafety).toBe('DIRECT_DELETE_UNKNOWN');
    expect(downloads.therapy.requiresUserIntent).toBe(true);
  });
});

describe('negative safety gates', () => {
  it.each([
    ['C:\\Users\\Ana\\Documents\\personal.data', 'UNKNOWN'],
    ['C:\\IA\\weights.bin', 'AMBIGUOUS'],
  ])('never recommends cleanup for %s recognition', async (filePath, status) => {
    const inspection = await inspectAndRecognize(filePath);
    expect(inspection.recognition?.status).toBe(status);
    const result = therapyEngine.evaluate(inspection);
    expect(result.therapy.recommendation).toBe('INSUFFICIENT_EVIDENCE');
    expect(result.therapy.directDeleteSafety).toBe('DIRECT_DELETE_UNKNOWN');
    expect(result.therapy.automationEligibility).toBe('NOT_AUTOMATABLE');
    expect(result.prognosis.status).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('blocks therapy for artificially low recognition confidence', async () => {
    const inspection = await inspectAndRecognize('C:\\Users\\Ana\\Downloads\\android-ndk-r27b-windows.zip', 'ARCHIVES');
    const low = { ...inspection, recognition: { ...inspection.recognition!, confidence: 'LOW' as const } };
    expect(therapyEngine.evaluate(low).therapy.recommendation).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('reduces therapy confidence when recognition exposes a conflict', async () => {
    const inspection = await inspectAndRecognize('C:\\Users\\Ana\\AppData\\Local\\Packages\\Ubuntu\\LocalState\\ext4.vhdx', 'DISK_IMAGES');
    const conflicted = { ...inspection, recognition: { ...inspection.recognition!, conflictingEvidence: [{ field: 'APPLICATION_ID' as const, hierarchy: 4 as const, weight: -20, description: 'Conflict.', value: 'other' }] } };
    expect(therapyEngine.evaluate(conflicted).therapy.confidence).toBe('MEDIUM');
  });

  it('blocks a destructive custom rule in a protected context', async () => {
    const inspection = await inspectAndRecognize('C:\\Users\\Ana\\Downloads\\android-ndk-r27b-windows.zip', 'ARCHIVES');
    const protectedInspection: FileInspection = { ...inspection, protection: { state: 'PROTECTED', reasons: ['test'] } };
    const base = therapyRegistry.find((rule) => rule.knowledgeId === 'ANDROID_NDK_ARCHIVE')!;
    const destructive: TherapyRule = { ...base, therapy: { ...base.therapy, recommendation: 'CLEAN', preferredMethod: 'MANUAL_REVIEW', directDeleteSafety: 'DIRECT_DELETE_ACCEPTABLE' }, overrides: [] };
    const result = new PrognosisTherapyEngine([destructive]).evaluate(protectedInspection);
    expect(result.therapy.recommendation).toBe('DO_NOT_DELETE_DIRECTLY');
    expect(result.therapy.directDeleteSafety).toBe('DIRECT_DELETE_DANGEROUS');
    expect(result.therapy.evidence.some((item) => item.code === 'PROTECTED_CONTEXT_GUARD')).toBe(true);
  });
});

describe('no execution coupling and performance', () => {
  it('adds official provenance without allowing web evidence to choose or change therapy', async () => {
    const inspection = await inspectAndRecognize('C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\userdata-qemu.img.qcow2', 'DISK_IMAGES');
    const withoutOfficial = therapyEngine.evaluate(inspection);
    const officialKnowledge = officialKnowledgeLibrary.get(inspection.recognition!.knowledgeId as string)!;
    const withOfficial = therapyEngine.evaluate({ ...inspection, officialKnowledge });
    expect(withOfficial.therapy.recommendation).toBe(withoutOfficial.therapy.recommendation);
    expect(withOfficial.therapy.preferredMethod).toBe(withoutOfficial.therapy.preferredMethod);
    expect(withOfficial.therapy.directDeleteSafety).toBe(withoutOfficial.therapy.directDeleteSafety);
    expect(withOfficial.therapy.provenance).toMatchObject({ officialKnowledgeId: officialKnowledge.id, officialKnowledgeVersion: 1, officialStatus: 'VERIFIED' });
    expect(withOfficial.therapy.evidence.map((item) => item.type)).toContain('OFFICIAL_CLAIM');
    expect(withOfficial.therapy.evidence.map((item) => item.type)).toContain('OFFICIAL_SOURCE');
    expect(withoutOfficial.therapy.provenance.officialStatus).toBe('UNMAPPED');
  });

  it('operates only on existing inspection/recognition and records small local timing', async () => {
    const inspection = await inspectAndRecognize('C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\userdata-qemu.img.qcow2', 'DISK_IMAGES');
    statFile.mockClear();
    const result = therapyEngine.evaluate(inspection);
    expect(statFile).not.toHaveBeenCalled();
    expect(result.performance.registryMatchingMs).toBeGreaterThanOrEqual(0);
    expect(result.performance.contextOverrideMs).toBeGreaterThanOrEqual(0);
    expect(result.performance.totalMs).toBeGreaterThanOrEqual(0);
  });

  it('contains no cleanup executor, action, filesystem, subprocess, network, web or AI integration', async () => {
    const files = ['therapy-registry.ts', 'prognosis-therapy-engine.ts'];
    const source = (await Promise.all(files.map((file) => readFile(path.join(process.cwd(), 'src/storage/therapy', file), 'utf8')))).join('\n');
    expect(source).not.toMatch(/SafeCleanupExecutor|prepareCleanup|executeCleanup|cleanup\.known-|node:fs|node:child_process|fetch\(|WebSocket|node:http|node:https|unlink|rename|chmod|rm\(|open\(/i);
    expect(source).not.toMatch(/OFFICIAL_DOCUMENTATION|WEB_RESEARCH|AI_ANALYSIS/);
  });
});
