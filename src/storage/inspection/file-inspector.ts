import { stat } from 'node:fs/promises';
import path from 'node:path';
import type {
  FileInspection, FileInspectionRequest, InspectionConfidence, InspectionEvidence, SignatureStatus,
} from '../../shared/contracts.js';
import { parentDirectories, resolveApplicationContext, resolveKnownLocations } from './known-locations.js';
import { WindowsMetadataProvider, type ExecutableMetadataProvider, type PlatformFileMetadata } from './windows-metadata-provider.js';

const executableExtensions = new Set(['exe', 'dll', 'msi']);
const unknownPlatformMetadata = (signature: SignatureStatus): PlatformFileMetadata => ({
  attributes: 'unknown', productName: 'unknown', companyName: 'unknown', description: 'unknown', fileVersion: 'unknown',
  productVersion: 'unknown', copyright: 'unknown', signatureStatus: signature, signer: 'unknown', metadataMs: 0, signatureMs: 0,
});
const iso = (value: Date | undefined) => value && Number.isFinite(value.getTime()) ? value.toISOString() : 'unknown';
const classifyConfidence = (evidence: readonly InspectionEvidence[], applicationConfidence: InspectionConfidence | undefined): InspectionConfidence => {
  if (applicationConfidence === 'HIGH') return 'HIGH';
  const codes = new Set(evidence.map((item) => item.code));
  if ((codes.has('ANDROID_IMAGE_PATTERN') && evidence.some((item) => item.code === 'LOCATION_ANDROID_AVD' || item.code === 'LOCATION_ANDROID_SDK')) || codes.has('WSL_EXT4_PATTERN')) return 'HIGH';
  if (applicationConfidence === 'MEDIUM' || evidence.some((item) => item.code === 'AUTHENTICODE_VALID' || item.type === 'VERSION_RESOURCE')) return 'MEDIUM';
  if (evidence.some((item) => item.type === 'EXTENSION' || item.type === 'KNOWN_PATTERN' || item.type === 'KNOWN_LOCATION')) return 'LOW';
  return 'UNKNOWN';
};

function patternEvidence(fileName: string, fullPath: string): InspectionEvidence[] {
  const evidence: InspectionEvidence[] = [];
  if (/^(?:system|ram)\.img$/i.test(fileName) || /^userdata-qemu\.img\.qcow2$/i.test(fileName)) evidence.push({ type: 'KNOWN_PATTERN', code: 'ANDROID_IMAGE_PATTERN', detail: 'Nome conhecido de imagem do Android Emulator.' });
  if (/^ext4\.vhdx$/i.test(fileName) && /(?:\\wsl\\|\\localstate\\)/i.test(fullPath)) evidence.push({ type: 'KNOWN_PATTERN', code: 'WSL_EXT4_PATTERN', detail: 'Nome e localização compatíveis com disco virtual do WSL.' });
  if (/^android-ndk-r[\w.-]+-windows\.zip$/i.test(fileName)) evidence.push({ type: 'KNOWN_PATTERN', code: 'ANDROID_NDK_ARCHIVE', detail: 'Nome compatível com pacote do Android NDK para Windows.' });
  if (/^weights\.bin$/i.test(fileName)) evidence.push({ type: 'KNOWN_PATTERN', code: 'GENERIC_MODEL_WEIGHTS_NAME', detail: 'Nome frequentemente usado para pesos de modelo; isoladamente não identifica a origem.' });
  if (/^cc_win_2_swencode\.yuv$/i.test(fileName)) evidence.push({ type: 'KNOWN_PATTERN', code: 'CAPCUT_SWENCODE_PATTERN', detail: 'Nome de artefato de codificação; o aplicativo só é identificado quando o caminho fornece evidência.' });
  return evidence;
}

export interface FileInspectorDependencies {
  metadataProvider?: ExecutableMetadataProvider;
  statFile?: typeof stat;
}

export class FileInspector {
  private readonly metadataProvider: ExecutableMetadataProvider;
  private readonly statFile: typeof stat;

  constructor(dependencies: FileInspectorDependencies = {}) {
    this.metadataProvider = dependencies.metadataProvider ?? new WindowsMetadataProvider();
    this.statFile = dependencies.statFile ?? stat;
  }

  async inspect(request: FileInspectionRequest): Promise<FileInspection> {
    const started = performance.now();
    const fullPath = path.win32.normalize(request.path);
    const name = request.known?.name ?? path.win32.basename(fullPath);
    const rawExtension = path.win32.extname(name).replace(/^\./, '').toLowerCase();
    const extension = rawExtension || 'unknown';
    const executable = rawExtension ? executableExtensions.has(rawExtension) : false;
    const locationStarted = performance.now();
    const location = resolveKnownLocations(fullPath);
    const application = resolveApplicationContext(fullPath);
    const contextResolutionMs = Math.round(performance.now() - locationStarted);
    const evidence: InspectionEvidence[] = [
      ...location.evidence,
      ...(rawExtension ? [{ type: 'EXTENSION' as const, code: 'FILE_EXTENSION', detail: `Extensão .${rawExtension}.` }] : []),
      ...patternEvidence(name, fullPath),
      ...(application === 'unknown' ? [] : application.evidence),
    ];
    if (request.known?.category) evidence.push({ type: 'STORAGE_CLASSIFICATION', code: `CATEGORY_${request.known.category}`, detail: `Categoria produzida pelo analisador: ${request.known.category}.` });
    if (request.known?.classificationEvidence) evidence.push({ type: 'STORAGE_CLASSIFICATION', code: String(request.known.classificationEvidence), detail: 'Evidência de classificação reutilizada do scan.' });

    const cloudOnly = request.known?.availability === 'CLOUD_ONLY';
    let localStat: Awaited<ReturnType<typeof stat>> | undefined;
    let statMs = 0;
    if (!cloudOnly) {
      const statStarted = performance.now();
      try { localStat = await this.statFile(fullPath); } catch { /* Unknown remains explicit. */ }
      statMs = Math.round(performance.now() - statStarted);
    }
    if (localStat) evidence.push({ type: 'FILE_METADATA', code: 'LOCAL_FILE_STAT', detail: 'Metadados lidos localmente sem abrir ou executar o arquivo.' });

    let platform = unknownPlatformMetadata(executable ? 'UNKNOWN' : 'NOT_APPLICABLE');
    if (!cloudOnly && localStat) platform = await this.metadataProvider.inspect(fullPath, executable);
    if (platform.productName !== 'unknown' || platform.description !== 'unknown' || platform.fileVersion !== 'unknown') evidence.push({ type: 'VERSION_RESOURCE', code: 'WINDOWS_VERSION_RESOURCE', detail: 'Recurso de versão fornecido pelo Windows.' });
    if (platform.signatureStatus === 'VALID_SIGNED') evidence.push({ type: 'DIGITAL_SIGNATURE', code: 'AUTHENTICODE_VALID', detail: 'Assinatura Authenticode válida segundo o Windows.' });
    else if (platform.signatureStatus === 'SIGNED_INVALID_OR_UNTRUSTED') evidence.push({ type: 'DIGITAL_SIGNATURE', code: 'AUTHENTICODE_INVALID_OR_UNTRUSTED', detail: 'Assinatura presente, mas inválida ou não confiável.' });
    else if (platform.signatureStatus === 'UNSIGNED') evidence.push({ type: 'DIGITAL_SIGNATURE', code: 'AUTHENTICODE_UNSIGNED', detail: 'O Windows informou que o arquivo não é assinado.' });

    const associatedApplication = platform.productName !== 'unknown' ? platform.productName : application === 'unknown' ? 'unknown' : application.name;
    const publisher = platform.signer !== 'unknown' ? platform.signer : platform.companyName !== 'unknown' ? platform.companyName : application === 'unknown' ? 'unknown' : application.publisher;
    const confidence = classifyConfidence(evidence, application === 'unknown' ? undefined : application.confidence);
    const createdAt = request.known?.createdAt ?? iso(localStat?.birthtime);
    const modifiedAt = request.known?.modifiedAt ?? iso(localStat?.mtime);
    const logicalSize = request.known?.logicalBytes ?? (localStat ? Number(localStat.size) : 'unknown');
    const protectionReasons = ['Inspector somente leitura; nenhuma ação de alteração está disponível.'];
    const protectedLocation = location.knownLocations.some((item) => item === 'WINDOWS' || item === 'SYSTEM32' || item === 'PROGRAM_FILES' || item === 'PROGRAM_FILES_X86');
    if (protectedLocation) protectionReasons.push('Localização de sistema ou instalação reconhecida.');
    if (cloudOnly) protectionReasons.push('Arquivo somente na nuvem: metadados adicionais não foram consultados para evitar hidratação.');

    const metadata: FileInspection['metadata'] = {
      logicalSize, occupiedSize: request.known?.occupiedBytes ?? 'unknown', createdAt: createdAt || 'unknown', modifiedAt: modifiedAt || 'unknown',
      fileAttributes: platform.attributes, storageCategory: request.known?.category ?? 'unknown', classificationEvidence: request.known?.classificationEvidence ?? 'unknown',
      classificationConfidence: request.known?.classificationConfidence ?? 'UNKNOWN', storageTarget: request.known?.storageTarget ?? 'unknown',
      cloudLocalState: request.known?.availability ?? (localStat ? 'LOCAL' : 'UNKNOWN'), executableMetadata: executable ? (platform.productName === 'unknown' && platform.description === 'unknown' && platform.fileVersion === 'unknown' ? 'unavailable' : 'available') : 'not_applicable',
      digitalSignature: platform.signatureStatus, publisher, productName: platform.productName, fileVersion: platform.fileVersion,
      productVersion: platform.productVersion, description: platform.description, copyright: platform.copyright, associatedApplication,
    };
    const unknowns = Object.entries(metadata).filter(([, value]) => value === 'unknown' || value === 'UNKNOWN').map(([key]) => key);
    if (application === 'unknown') unknowns.push('application');
    return {
      identity: { name, fullPath, extension },
      context: { primary: location.primary, label: location.label, knownLocations: location.knownLocations, parentDirectories: parentDirectories(fullPath), knownContext: request.known?.classificationEvidence ?? (location.primary === 'UNKNOWN' ? 'unknown' : location.label) },
      application, metadata, evidence, confidence,
      protection: { state: protectedLocation ? 'PROTECTED' : 'READ_ONLY_INSPECTION', reasons: protectionReasons }, unknowns,
      performance: { totalMs: Math.round(performance.now() - started), metadataRetrievalMs: statMs + platform.metadataMs, signatureVerificationMs: platform.signatureMs, contextResolutionMs },
      recommendation: 'NOT_PROVIDED',
    };
  }
}
