import { describe, expect, it, vi } from 'vitest';
import type { FileInspectionRequest } from '../src/shared/contracts';
import { AIAdvisorService } from '../src/storage/advisor/ai-advisor-service';
import { FileInspector } from '../src/storage/inspection/file-inspector';
import type { ExecutableMetadataProvider } from '../src/storage/inspection/windows-metadata-provider';
import { officialKnowledgeLibrary } from '../src/storage/official-knowledge/official-knowledge-library';
import { RecognitionEngine } from '../src/storage/recognition/recognition-engine';
import { PrognosisTherapyEngine } from '../src/storage/therapy/prognosis-therapy-engine';

const metadataProvider: ExecutableMetadataProvider = {
  inspect: vi.fn().mockResolvedValue({ attributes: ['Archive'], productName: 'unknown', companyName: 'unknown', description: 'unknown', fileVersion: 'unknown', productVersion: 'unknown', copyright: 'unknown', signatureStatus: 'NOT_APPLICABLE', signer: 'unknown', metadataMs: 0, signatureMs: 0 }),
};
const inspector = new FileInspector({ metadataProvider, statFile: vi.fn().mockResolvedValue({ size: 1, birthtime: new Date(), mtime: new Date() }) as never });
const recognitionEngine = new RecognitionEngine();
const therapyEngine = new PrognosisTherapyEngine();

const cases = [
  { name: 'WSL ext4.vhdx', path: 'C:\\Users\\Ana\\AppData\\Local\\Packages\\CanonicalGroupLimited.Ubuntu\\LocalState\\ext4.vhdx', size: 12_884_901_888, category: 'DISK_IMAGES', knowledge: 'WSL_EXT4_VHDX', confidence: 'HIGH', official: 'VERIFIED', therapy: 'DO_NOT_DELETE_DIRECTLY', method: 'WSL_MANAGEMENT', direct: 'DIRECT_DELETE_DANGEROUS' },
  { name: 'Chrome weights.bin', path: 'C:\\Users\\Ana\\AppData\\Local\\Google\\Chrome\\User Data\\OptGuideOnDeviceModel\\2026.1\\weights.bin', size: 1_610_612_736, category: 'OTHER', knowledge: 'CHROME_ON_DEVICE_MODEL_WEIGHTS', confidence: 'HIGH', official: 'PARTIALLY_VERIFIED', therapy: 'REVIEW', method: 'APPLICATION_SETTINGS', direct: 'DIRECT_DELETE_UNKNOWN' },
  { name: 'Android system.img', path: 'C:\\Users\\Ana\\AppData\\Local\\Android\\Sdk\\system-images\\android-35\\google_apis\\x86_64\\system.img', size: 2_147_483_648, category: 'DISK_IMAGES', knowledge: 'ANDROID_SYSTEM_IMAGE', confidence: 'HIGH', official: 'VERIFIED', therapy: 'REMOVE_VIA_SYSTEM_TOOL', method: 'SDK_MANAGER', direct: 'DIRECT_DELETE_NOT_RECOMMENDED' },
  { name: 'ZIP na Lixeira', path: 'C:\\$Recycle.Bin\\S-1-5-21\\archive.zip', size: 734_003_200, category: 'ARCHIVES', knowledge: 'WINDOWS_RECYCLE_BIN_ITEM', confidence: 'HIGH', official: 'VERIFIED', therapy: 'REVIEW', method: 'RECYCLE_BIN', direct: 'DIRECT_DELETE_NOT_RECOMMENDED' },
  { name: 'DaVinci na Lixeira', path: 'C:\\$Recycle.Bin\\S-1-5-21\\DaVinci_Resolve_20_Windows.exe', size: 2_684_354_560, category: 'INSTALLERS', knowledge: 'DAVINCI_RESOLVE_INSTALLER', confidence: 'MEDIUM', official: 'PARTIALLY_VERIFIED', therapy: 'REVIEW', method: 'RECYCLE_BIN', direct: 'DIRECT_DELETE_NOT_RECOMMENDED' },
  { name: 'AVD ram.img', path: 'C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\snapshots\\default_boot\\ram.img', size: 536_870_912, category: 'DISK_IMAGES', knowledge: 'ANDROID_AVD_SNAPSHOT_RAM', confidence: 'HIGH', official: 'VERIFIED', therapy: 'REMOVE_VIA_APPLICATION', method: 'AVD_MANAGER', direct: 'DIRECT_DELETE_NOT_RECOMMENDED' },
  { name: 'AVD userdata', path: 'C:\\Users\\Ana\\.android\\avd\\Pixel.avd\\userdata-qemu.img.qcow2', size: 2_200_000_000, category: 'DISK_IMAGES', knowledge: 'ANDROID_AVD_USERDATA', confidence: 'HIGH', official: 'VERIFIED', therapy: 'DO_NOT_DELETE_DIRECTLY', method: 'AVD_MANAGER', direct: 'DIRECT_DELETE_DANGEROUS' },
  { name: 'SketchUp InstallShield', path: 'C:\\Program Files (x86)\\InstallShield Installation Information\\{GUID}\\SketchUp-2026-setup.exe', size: 943_718_400, category: 'INSTALLERS', knowledge: 'INSTALLSHIELD_INSTALLATION_CACHE', confidence: 'HIGH', official: 'PARTIALLY_VERIFIED', therapy: 'KEEP', method: 'UNINSTALLER', direct: 'DIRECT_DELETE_NOT_RECOMMENDED' },
  { name: 'CapCut ByteBench', path: 'C:\\Users\\Ana\\AppData\\Local\\CapCut\\User Data\\Cache\\bytebench\\CC_win_2_swencode.yuv', size: 629_145_600, category: 'OTHER', knowledge: 'CAPCUT_BYTEBENCH_CACHE', confidence: 'HIGH', official: 'PARTIALLY_VERIFIED', therapy: 'REMOVE_VIA_APPLICATION', method: 'APPLICATION_SETTINGS', direct: 'DIRECT_DELETE_NOT_RECOMMENDED' },
  { name: 'Android NDK ZIP', path: 'C:\\Users\\Ana\\Downloads\\android-ndk-r27b-windows.zip', size: 1_288_490_188, category: 'ARCHIVES', knowledge: 'ANDROID_NDK_ARCHIVE', confidence: 'MEDIUM', official: 'VERIFIED', therapy: 'REVIEW', method: 'MANUAL_REVIEW', direct: 'DIRECT_DELETE_ACCEPTABLE' },
] as const;

async function evaluate(item: typeof cases[number]) {
  const request: FileInspectionRequest = { path: item.path, known: { logicalBytes: item.size, category: item.category } };
  const inspected = await inspector.inspect(request);
  const recognized = { ...inspected, recognition: recognitionEngine.recognize(inspected) };
  const grounded = { ...recognized, officialKnowledge: officialKnowledgeLibrary.get(recognized.recognition.knowledgeId) };
  return { ...grounded, guidance: therapyEngine.evaluate(grounded) };
}

describe('NCL-08F curated real-world validation matrix', () => {
  it.each(cases)('preserves identity, provenance and therapy for $name', async (item) => {
    const result = await evaluate(item);
    expect(result.metadata.logicalSize).toBe(item.size);
    expect(result.recognition.knowledgeId).toBe(item.knowledge);
    expect(result.recognition.confidence).toBe(item.confidence);
    expect(result.officialKnowledge?.status).toBe(item.official);
    expect(result.guidance.therapy.recommendation).toBe(item.therapy);
    expect(result.guidance.therapy.preferredMethod).toBe(item.method);
    expect(result.guidance.therapy.directDeleteSafety).toBe(item.direct);
    expect(result.guidance.therapy.expectedBenefit.kind).toBe('SPACE_INVOLVED');
    expect(result.guidance.execution).toBe('NOT_EXECUTED');
  });

  it('keeps the local Advisor subordinate for every curated case', async () => {
    for (const item of cases) {
      const inspection = await evaluate(item);
      const before = structuredClone(inspection.guidance);
      const answer = await new AIAdvisorService().ask({ inspection, userQuestion: 'Qual é a opção mais segura?' });
      expect(answer.execution).toBe('NOT_EXECUTED');
      expect(answer.response.recommendationExplanation).toContain(inspection.guidance.therapy.preferredMethod);
      expect(inspection.guidance).toEqual(before);
    }
  });
});
