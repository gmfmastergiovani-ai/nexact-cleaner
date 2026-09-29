import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { FileInspection, KnowledgeEntry } from '../src/shared/contracts';
import { FileInspector } from '../src/storage/inspection/file-inspector';
import { builtinKnowledgeRegistry, evidenceHierarchy, validateKnowledgeRegistry } from '../src/storage/recognition/knowledge-registry';
import { RecognitionEngine } from '../src/storage/recognition/recognition-engine';
import type { ExecutableMetadataProvider } from '../src/storage/inspection/windows-metadata-provider';

const metadataProvider: ExecutableMetadataProvider = {
  inspect: vi.fn().mockResolvedValue({ attributes: ['Archive'], productName: 'unknown', companyName: 'unknown', description: 'unknown', fileVersion: 'unknown', productVersion: 'unknown', copyright: 'unknown', signatureStatus: 'NOT_APPLICABLE', signer: 'unknown', metadataMs: 0, signatureMs: 0 }),
};
const statFile = vi.fn().mockResolvedValue({ size: 1024, birthtime: new Date('2026-01-01T00:00:00Z'), mtime: new Date('2026-01-02T00:00:00Z') });
const inspector = new FileInspector({ metadataProvider, statFile: statFile as never });
const engine = new RecognitionEngine();

async function recognize(filePath: string, known: Parameters<FileInspector['inspect']>[0]['known'] = {}) {
  return engine.recognize(await inspector.inspect({ path: filePath, known }));
}

describe('versioned built-in knowledge registry', () => {
  it('contains every NCL-08B entry with a version and internal source', () => {
    expect(builtinKnowledgeRegistry.map((entry) => entry.id)).toEqual([
      'WSL_EXT4_VHDX', 'CHROME_ON_DEVICE_MODEL_WEIGHTS', 'ANDROID_SYSTEM_IMAGE', 'WINDOWS_RECYCLE_BIN_ITEM',
      'ANDROID_AVD_SNAPSHOT_RAM', 'ANDROID_AVD_USERDATA', 'INSTALLSHIELD_INSTALLATION_CACHE',
      'CAPCUT_BYTEBENCH_CACHE', 'ANDROID_NDK_ARCHIVE', 'DAVINCI_RESOLVE_INSTALLER',
    ]);
    expect(builtinKnowledgeRegistry.every((entry) => entry.version === 1 && entry.source === 'NCL_BUILTIN_KNOWLEDGE')).toBe(true);
    expect(validateKnowledgeRegistry()).toEqual([]);
    expect(evidenceHierarchy.map((item) => item.level)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('rejects duplicate id/version pairs and invalid policies', () => {
    const original = builtinKnowledgeRegistry[0];
    const invalid = { ...original, confidencePolicy: { ...original.confidencePolicy, highMinimumScore: 1, mediumMinimumScore: 2 } };
    expect(validateKnowledgeRegistry([original, original, invalid])).toEqual(expect.arrayContaining([
      'Duplicate knowledge entry WSL_EXT4_VHDX@1', 'Invalid confidence thresholds for WSL_EXT4_VHDX',
    ]));
  });

  it('allows a new data-driven entry without changing the engine', async () => {
    const custom: KnowledgeEntry = {
      id: 'CUSTOM_LOG', version: 1, source: 'NCL_BUILTIN_KNOWLEDGE', canonicalName: 'Custom log', category: 'APPLICATION_COMPONENT',
      technology: 'Custom', vendor: 'unknown', description: 'Custom log file.', typicalPurpose: 'Record events.', componentRole: 'USER_DATA',
      recognitionRules: [{ field: 'EXTENSION', operator: 'EQUALS', value: 'customlog', weight: 70, hierarchy: 5, description: 'Custom extension.', required: true }],
      requiredEvidence: ['Custom extension'], supportingEvidence: [], conflictingEvidence: [],
      confidencePolicy: { highMinimumScore: 100, mediumMinimumScore: 60, requireContextForHigh: true }, unknowns: [],
    };
    const inspection = await inspector.inspect({ path: 'C:\\Demo\\events.customlog' });
    expect(new RecognitionEngine([custom]).recognize(inspection).knowledgeId).toBe('CUSTOM_LOG');
  });
});

describe('Knowledge & Recognition Engine real cases', () => {
  it.each([
    ['C:\\Users\\Ana\\AppData\\Local\\Packages\\CanonicalGroupLimited.Ubuntu\\LocalState\\ext4.vhdx', 'WSL_EXT4_VHDX', 'RECOGNIZED', 'VIRTUAL_DISK', 'VIRTUAL_DISK'],
    ['C:\\Users\\Ana\\AppData\\Local\\Google\\Chrome\\User Data\\OptGuideOnDeviceModel\\2026.1\\weights.bin', 'CHROME_ON_DEVICE_MODEL_WEIGHTS', 'RECOGNIZED', 'APPLICATION_COMPONENT', 'MODEL_DATA'],
    ['C:\\Users\\Ana\\AppData\\Local\\Android\\Sdk\\system-images\\android-35\\google_apis\\x86_64\\system.img', 'ANDROID_SYSTEM_IMAGE', 'RECOGNIZED', 'EMULATOR_COMPONENT', 'SYSTEM_IMAGE'],
    ['C:\\$Recycle.Bin\\S-1-5-21\\archive.zip', 'WINDOWS_RECYCLE_BIN_ITEM', 'RECOGNIZED', 'RECYCLE_BIN_ITEM', 'USER_DATA'],
    ['C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\snapshots\\default_boot\\ram.img', 'ANDROID_AVD_SNAPSHOT_RAM', 'RECOGNIZED', 'SNAPSHOT', 'SNAPSHOT'],
    ['C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\userdata-qemu.img.qcow2', 'ANDROID_AVD_USERDATA', 'RECOGNIZED', 'USER_DATA', 'USER_DATA'],
    ['C:\\Program Files (x86)\\InstallShield Installation Information\\{GUID}\\SketchUp-2026-setup.exe', 'INSTALLSHIELD_INSTALLATION_CACHE', 'RECOGNIZED', 'INSTALLER', 'INSTALLER'],
    ['C:\\Users\\Ana\\AppData\\Local\\CapCut\\User Data\\Cache\\bytebench\\CC_win_2_swencode.yuv', 'CAPCUT_BYTEBENCH_CACHE', 'RECOGNIZED', 'APPLICATION_CACHE', 'CACHE'],
    ['C:\\Downloads\\android-ndk-r27b-windows.zip', 'ANDROID_NDK_ARCHIVE', 'PROBABLE', 'DOWNLOAD_PACKAGE', 'PACKAGE'],
  ] as const)('recognizes %s as %s', async (filePath, knowledgeId, status, category, role) => {
    const result = await recognize(filePath, { category: /\.(?:img|vhdx|qcow2)$/i.test(filePath) ? 'DISK_IMAGES' : undefined });
    expect(result.knowledgeId).toBe(knowledgeId);
    expect(result.status).toBe(status);
    expect(result.category).toBe(category);
    expect(result.componentRole).toBe(role);
    expect(result.evidence.length).toBeGreaterThan(0);
    expect(result.recommendation).toBe('NOT_PROVIDED');
  });

  it('keeps DaVinci identity, application and Recycle Bin location as separate contexts', async () => {
    const result = await recognize('C:\\$Recycle.Bin\\S-1-5-21\\DaVinci_Resolve_20_Windows.exe', { category: 'INSTALLERS' });
    expect(result.knowledgeId).toBe('DAVINCI_RESOLVE_INSTALLER');
    expect(result.category).toBe('INSTALLER');
    expect(result.contexts.location.id).toBe('RECYCLE_BIN');
    expect(result.contexts.application).not.toBe('unknown');
    if (result.contexts.application !== 'unknown') expect(result.contexts.application.name).toBe('DaVinci Resolve');
    expect(result.status).toBe('PROBABLE');
  });

  it('surfaces an internal Windows Recycle Bin name as supporting evidence', async () => {
    const result = await recognize('C:\\$Recycle.Bin\\S-1-5-21\\$RABC123.zip');
    expect(result.knowledgeId).toBe('WINDOWS_RECYCLE_BIN_ITEM');
    expect(result.evidence.some((item) => /Nome interno/.test(item.description))).toBe(true);
    expect(result.unknowns).toEqual(expect.arrayContaining(['originalName', 'originalLocation', 'deletionDate']));
  });

  it('distinguishes an NDK archive from an active installation', async () => {
    const result = await recognize('C:\\Downloads\\android-ndk-r27b-windows.zip', { category: 'ARCHIVES' });
    expect(result.componentRole).toBe('PACKAGE');
    expect(result.typicalPurpose).toMatch(/distribuir/i);
    expect(result.unknowns).toContain('installationState');
  });

  it('keeps SketchUp application context alongside the InstallShield cache identity', async () => {
    const result = await recognize('C:\\Program Files (x86)\\InstallShield Installation Information\\{GUID}\\SketchUp-2026-setup.exe');
    expect(result.knowledgeId).toBe('INSTALLSHIELD_INSTALLATION_CACHE');
    expect(result.contexts.application).not.toBe('unknown');
    if (result.contexts.application !== 'unknown') expect(result.contexts.application.name).toBe('SketchUp');
    expect(result.contexts.location.id).toBe('PROGRAM_FILES_X86');
  });
});

describe('false-recognition protection and ambiguity', () => {
  it.each([
    ['C:\\Projetos\\ext4.vhdx', 'WSL_EXT4_VHDX'],
    ['C:\\IA\\weights.bin', 'CHROME_ON_DEVICE_MODEL_WEIGHTS'],
    ['C:\\backup\\system.img', 'ANDROID_SYSTEM_IMAGE'],
    ['C:\\videos\\ram.img', 'ANDROID_AVD_SNAPSHOT_RAM'],
  ])('does not strongly recognize generic name %s', async (filePath, possibleKnowledgeId) => {
    const result = await recognize(filePath);
    expect(result.confidence).not.toBe('HIGH');
    expect(result.status).toBe('AMBIGUOUS');
    expect(result.knowledgeId).toBe('unknown');
    expect(result.candidateKnowledgeIds).toContain(possibleKnowledgeId);
    expect(result.unknowns.some((item) => item.startsWith('missing:'))).toBe(true);
  });

  it('keeps generic setup.exe unknown and does not invent an application', async () => {
    const result = await recognize('C:\\Downloads\\setup.exe');
    expect(result.status).toBe('UNKNOWN');
    expect(result.knowledgeId).toBe('unknown');
    expect(result.contexts.application).toBe('unknown');
  });

  it('does not treat a generic valid signature as DaVinci identity evidence', async () => {
    const base = await inspector.inspect({ path: 'C:\\Downloads\\setup.exe' });
    const signed: FileInspection = { ...base, evidence: [...base.evidence, { type: 'DIGITAL_SIGNATURE', code: 'AUTHENTICODE_VALID', detail: 'Valid signature.' }] };
    expect(engine.recognize(signed).status).toBe('UNKNOWN');
  });

  it('exposes conflicting evidence and reduces confidence', async () => {
    const base = await inspector.inspect({ path: 'C:\\IA\\weights.bin' });
    const conflicting: FileInspection = {
      ...base,
      application: { id: 'microsoft-edge', name: 'Microsoft Edge', publisher: 'Microsoft Corporation', confidence: 'HIGH', evidence: [] },
    };
    const result = engine.recognize(conflicting);
    expect(result.knowledgeId).toBe('unknown');
    expect(result.candidateKnowledgeIds).toContain('CHROME_ON_DEVICE_MODEL_WEIGHTS');
    expect(result.conflictingEvidence).toHaveLength(1);
    expect(result.confidence).toBe('LOW');
    expect(result.status).toBe('AMBIGUOUS');
  });

  it('returns explicit unknowns when no entry has a meaningful anchor', async () => {
    const result = await recognize('C:\\Mystery\\opaque.data');
    expect(result.status).toBe('UNKNOWN');
    expect(result.category).toBe('UNKNOWN');
    expect(result.componentRole).toBe('UNKNOWN');
    expect(result.unknowns).toEqual(expect.arrayContaining(['technicalIdentity', 'typicalPurpose']));
  });
});

describe('recognition safety and performance', () => {
  it('evaluates an existing inspection without filesystem or network APIs', async () => {
    const inspection = await inspector.inspect({ path: 'C:\\IA\\weights.bin' });
    statFile.mockClear();
    const result = engine.recognize(inspection);
    expect(statFile).not.toHaveBeenCalled();
    expect(result.performance.registryMatchingMs).toBeGreaterThanOrEqual(0);
    expect(result.performance.evidenceEvaluationMs).toBeGreaterThanOrEqual(0);
    expect(result.performance.totalMs).toBeGreaterThanOrEqual(0);
  });

  it('contains no mutation, subprocess, network, web or AI capability', async () => {
    const files = ['knowledge-registry.ts', 'recognition-engine.ts'];
    const source = (await Promise.all(files.map((file) => readFile(path.join(process.cwd(), 'src/storage/recognition', file), 'utf8')))).join('\n');
    expect(source).not.toMatch(/node:fs|node:child_process|fetch\(|WebSocket|node:http|node:https|unlink|rename|chmod|rm\(|open\(/i);
    expect(source).not.toMatch(/OFFICIAL_DOCUMENTATION'\s*[,}]|WEB_RESEARCH'\s*[,}]|AI_ANALYSIS'\s*[,}]/);
  });
});
