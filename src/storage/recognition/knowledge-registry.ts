import type { KnowledgeEntry, RecognitionCondition } from '../../shared/contracts.js';

export const evidenceHierarchy = [
  { level: 1, label: 'Assinatura digital e recursos de versão' },
  { level: 2, label: 'Localização conhecida altamente específica' },
  { level: 3, label: 'Combinação de path e filename ou padrão altamente específico' },
  { level: 4, label: 'Aplicativo identificado' },
  { level: 5, label: 'Extensão e classificação de armazenamento' },
  { level: 6, label: 'Filename isolado e genérico' },
] as const;

const condition = (
  field: RecognitionCondition['field'],
  operator: RecognitionCondition['operator'],
  value: string,
  weight: number,
  hierarchy: RecognitionCondition['hierarchy'],
  description: string,
  options: Pick<RecognitionCondition, 'required' | 'contextual'> = {},
): RecognitionCondition => ({ field, operator, value, weight, hierarchy, description, ...options });

const builtin = (entry: Omit<KnowledgeEntry, 'source' | 'version'>): KnowledgeEntry => ({
  ...entry,
  version: 1,
  source: 'NCL_BUILTIN_KNOWLEDGE',
});

export const builtinKnowledgeRegistry: readonly KnowledgeEntry[] = [
  builtin({
    id: 'WSL_EXT4_VHDX', canonicalName: 'WSL — Linux filesystem virtual disk', category: 'VIRTUAL_DISK',
    technology: 'Windows Subsystem for Linux', vendor: 'Microsoft Corporation', componentRole: 'VIRTUAL_DISK',
    description: 'Disco virtual usado por um ambiente ou distribuição WSL para armazenar um filesystem Linux.',
    typicalPurpose: 'Persistir o filesystem e os dados Linux de uma distribuição ou ambiente WSL.',
    recognitionRules: [
      condition('NAME', 'EQUALS', 'ext4.vhdx', 10, 6, 'Nome ext4.vhdx.', { required: true }),
      condition('CONTEXT', 'EQUALS', 'WSL', 80, 2, 'Localização WSL altamente específica.', { required: true, contextual: true }),
      condition('EXTENSION', 'EQUALS', 'vhdx', 15, 5, 'Extensão de disco virtual VHDX.'),
      condition('APPLICATION_ID', 'EQUALS', 'wsl', 35, 4, 'Aplicativo WSL identificado.', { contextual: true }),
    ], requiredEvidence: ['Nome ext4.vhdx', 'Contexto WSL'], supportingEvidence: ['Extensão VHDX', 'Aplicativo WSL'],
    conflictingEvidence: [condition('APPLICATION_ID', 'NOT_MATCHES', '^wsl$', 35, 4, 'Aplicativo identificado é incompatível com WSL.')],
    confidencePolicy: { highMinimumScore: 100, mediumMinimumScore: 80, requireContextForHigh: true }, unknowns: [],
  }),
  builtin({
    id: 'CHROME_ON_DEVICE_MODEL_WEIGHTS', canonicalName: 'Chrome — On-device model weights', category: 'APPLICATION_COMPONENT',
    technology: 'Google Chrome on-device model', vendor: 'Google LLC', componentRole: 'MODEL_DATA',
    description: 'Arquivo de pesos usado por um modelo local do Google Chrome.',
    typicalPurpose: 'Fornecer parâmetros de modelo para processamento local no Chrome.',
    recognitionRules: [
      condition('NAME', 'EQUALS', 'weights.bin', 10, 6, 'Nome genérico weights.bin.', { required: true }),
      condition('PATH', 'MATCHES', '\\\\Google\\\\Chrome\\\\User Data\\\\.*OptGuideOnDeviceModel(?:\\\\|$)', 80, 2, 'Path específico OptGuideOnDeviceModel do Chrome.', { required: true, contextual: true }),
      condition('APPLICATION_ID', 'EQUALS', 'google-chrome', 35, 4, 'Google Chrome identificado.', { contextual: true }),
    ], requiredEvidence: ['Nome weights.bin', 'Path Chrome User Data/OptGuideOnDeviceModel'], supportingEvidence: ['Aplicativo Google Chrome'],
    conflictingEvidence: [condition('APPLICATION_ID', 'NOT_MATCHES', '^google-chrome$', 40, 4, 'Outro aplicativo foi identificado para o arquivo.')],
    confidencePolicy: { highMinimumScore: 100, mediumMinimumScore: 80, requireContextForHigh: true }, unknowns: [],
  }),
  builtin({
    id: 'ANDROID_SYSTEM_IMAGE', canonicalName: 'Android Emulator — System Image', category: 'EMULATOR_COMPONENT',
    technology: 'Android Emulator', vendor: 'Google LLC', componentRole: 'SYSTEM_IMAGE',
    description: 'Imagem de sistema usada pelo Android Emulator.', typicalPurpose: 'Fornecer o sistema Android inicializado por um dispositivo virtual.',
    recognitionRules: [
      condition('NAME', 'EQUALS', 'system.img', 10, 6, 'Nome system.img.', { required: true }),
      condition('PATH', 'MATCHES', '\\\\Android\\\\Sdk\\\\system-images\\\\', 80, 2, 'Path específico de system-images do Android SDK.', { required: true, contextual: true }),
      condition('APPLICATION_ID', 'EQUALS', 'android', 35, 4, 'Android SDK/Emulator identificado.', { contextual: true }),
      condition('CATEGORY', 'EQUALS', 'DISK_IMAGES', 20, 5, 'Classificação como imagem de disco.'),
    ], requiredEvidence: ['Nome system.img', 'Path Android SDK/system-images'], supportingEvidence: ['Android Emulator', 'Categoria Disk Images'],
    conflictingEvidence: [condition('APPLICATION_ID', 'NOT_MATCHES', '^android$', 35, 4, 'Aplicativo identificado não é Android.')],
    confidencePolicy: { highMinimumScore: 100, mediumMinimumScore: 80, requireContextForHigh: true }, unknowns: [],
  }),
  builtin({
    id: 'WINDOWS_RECYCLE_BIN_ITEM', canonicalName: 'Windows Recycle Bin item', category: 'RECYCLE_BIN_ITEM',
    technology: 'Windows Recycle Bin', vendor: 'Microsoft Corporation', componentRole: 'USER_DATA',
    description: 'Item localizado na Lixeira do Windows; pode ter nome interno atribuído pelo sistema.',
    typicalPurpose: 'Manter temporariamente um item excluído e seus metadados de restauração quando disponíveis.',
    recognitionRules: [
      condition('CONTEXT', 'EQUALS', 'RECYCLE_BIN', 90, 2, 'Localização efetiva dentro de $Recycle.Bin.', { required: true, contextual: true }),
      condition('NAME', 'MATCHES', '^\\$[RI][A-Z0-9]{6}(?:\\.|$)', 10, 3, 'Nome interno atribuído pela Lixeira do Windows.'),
    ],
    requiredEvidence: ['Contexto $Recycle.Bin'], supportingEvidence: ['Metadata original da Lixeira, quando acessível'], conflictingEvidence: [],
    confidencePolicy: { highMinimumScore: 90, mediumMinimumScore: 70, requireContextForHigh: true }, unknowns: ['originalName', 'originalLocation', 'deletionDate'],
  }),
  builtin({
    id: 'ANDROID_AVD_SNAPSHOT_RAM', canonicalName: 'Android Emulator — Snapshot RAM', category: 'SNAPSHOT',
    technology: 'Android Emulator', vendor: 'Google LLC', componentRole: 'SNAPSHOT',
    description: 'Imagem de estado de memória pertencente a um snapshot de Android Virtual Device.',
    typicalPurpose: 'Restaurar o estado de memória de uma sessão do emulador.',
    recognitionRules: [
      condition('NAME', 'EQUALS', 'ram.img', 10, 6, 'Nome ram.img.', { required: true }),
      condition('PATH', 'MATCHES', '\\\\.android\\\\avd\\\\.*\\\\snapshots\\\\', 80, 2, 'Path de snapshots dentro de um AVD.', { required: true, contextual: true }),
      condition('APPLICATION_ID', 'EQUALS', 'android', 35, 4, 'Android Emulator identificado.', { contextual: true }),
    ], requiredEvidence: ['Nome ram.img', 'Path AVD/snapshots'], supportingEvidence: ['Android Emulator'],
    conflictingEvidence: [condition('APPLICATION_ID', 'NOT_MATCHES', '^android$', 35, 4, 'Aplicativo identificado não é Android.')],
    confidencePolicy: { highMinimumScore: 100, mediumMinimumScore: 80, requireContextForHigh: true }, unknowns: [],
  }),
  builtin({
    id: 'ANDROID_AVD_USERDATA', canonicalName: 'Android Emulator — User Data Image', category: 'USER_DATA',
    technology: 'Android Emulator', vendor: 'Google LLC', componentRole: 'USER_DATA',
    description: 'Imagem gravável de dados persistentes de um Android Virtual Device.',
    typicalPurpose: 'Armazenar aplicativos, configurações e dados graváveis do dispositivo virtual.',
    recognitionRules: [
      condition('NAME', 'MATCHES', '^userdata-qemu\\.img(?:\\.qcow2)?$', 10, 6, 'Padrão userdata-qemu.', { required: true }),
      condition('CONTEXT', 'EQUALS', 'ANDROID_AVD', 80, 2, 'Localização Android AVD conhecida.', { required: true, contextual: true }),
      condition('APPLICATION_ID', 'EQUALS', 'android', 35, 4, 'Android Emulator identificado.', { contextual: true }),
      condition('CATEGORY', 'EQUALS', 'DISK_IMAGES', 20, 5, 'Classificação como imagem de disco.'),
    ], requiredEvidence: ['Padrão userdata-qemu', 'Contexto Android AVD'], supportingEvidence: ['Android Emulator', 'Categoria Disk Images'],
    conflictingEvidence: [condition('APPLICATION_ID', 'NOT_MATCHES', '^android$', 35, 4, 'Aplicativo identificado não é Android.')],
    confidencePolicy: { highMinimumScore: 100, mediumMinimumScore: 80, requireContextForHigh: true }, unknowns: [],
  }),
  builtin({
    id: 'INSTALLSHIELD_INSTALLATION_CACHE', canonicalName: 'InstallShield installation cache', category: 'INSTALLER',
    technology: 'InstallShield', vendor: 'Flexera', componentRole: 'INSTALLER',
    description: 'Artefato mantido no diretório de informações de instalação do InstallShield.',
    typicalPurpose: 'Apoiar manutenção, reparo ou desinstalação de software instalado via InstallShield.',
    recognitionRules: [
      condition('PATH', 'MATCHES', '\\\\Program Files \\(x86\\)\\\\InstallShield Installation Information\\\\', 85, 2, 'Diretório específico de cache do InstallShield.', { required: true, contextual: true }),
      condition('EXTENSION', 'MATCHES', '^(exe|msi|ini|hdr|cab)$', 15, 5, 'Formato comum de artefato de instalação.'),
    ], requiredEvidence: ['Path InstallShield Installation Information'], supportingEvidence: ['Metadata de produto/aplicativo'], conflictingEvidence: [],
    confidencePolicy: { highMinimumScore: 85, mediumMinimumScore: 70, requireContextForHigh: true }, unknowns: ['installedApplication'],
  }),
  builtin({
    id: 'CAPCUT_BYTEBENCH_CACHE', canonicalName: 'CapCut — Bytebench cache artifact', category: 'APPLICATION_CACHE',
    technology: 'CapCut', vendor: 'ByteDance', componentRole: 'CACHE',
    description: 'Artefato associado ao cache ou benchmark de codificação do CapCut.',
    typicalPurpose: 'Suportar medição ou processamento local de codificação no cache bytebench.',
    recognitionRules: [
      condition('PATH', 'MATCHES', '\\\\CapCut\\\\User Data\\\\Cache\\\\bytebench(?:\\\\|$)', 80, 2, 'Path específico bytebench do CapCut.', { required: true, contextual: true }),
      condition('NAME', 'MATCHES', '^CC_.*_swencode\\.yuv$', 10, 3, 'Padrão observado CC_*_swencode.yuv.'),
      condition('APPLICATION_ID', 'EQUALS', 'capcut', 35, 4, 'CapCut identificado.', { contextual: true }),
    ], requiredEvidence: ['Path CapCut/User Data/Cache/bytebench'], supportingEvidence: ['Padrão CC_*_swencode.yuv', 'Aplicativo CapCut'],
    conflictingEvidence: [condition('APPLICATION_ID', 'NOT_MATCHES', '^capcut$', 35, 4, 'Aplicativo identificado não é CapCut.')],
    confidencePolicy: { highMinimumScore: 100, mediumMinimumScore: 80, requireContextForHigh: true }, unknowns: [],
  }),
  builtin({
    id: 'ANDROID_NDK_ARCHIVE', canonicalName: 'Android NDK package for Windows', category: 'DOWNLOAD_PACKAGE',
    technology: 'Android Native Development Kit', vendor: 'Google LLC', componentRole: 'PACKAGE',
    description: 'Arquivo compactado de distribuição do Android NDK para Windows; não prova uma instalação ativa.',
    typicalPurpose: 'Distribuir uma versão do toolchain nativo Android para instalação ou extração.',
    recognitionRules: [
      condition('NAME', 'MATCHES', '^android-ndk-r[\\w.-]+-windows\\.zip$', 60, 3, 'Padrão específico do pacote Android NDK para Windows.', { required: true }),
      condition('EXTENSION', 'EQUALS', 'zip', 15, 5, 'Arquivo compactado ZIP.'),
    ], requiredEvidence: ['Padrão completo android-ndk-r*-windows.zip'], supportingEvidence: ['Extensão ZIP'], conflictingEvidence: [],
    confidencePolicy: { highMinimumScore: 100, mediumMinimumScore: 60, requireContextForHigh: true }, unknowns: ['installationState'],
  }),
  builtin({
    id: 'DAVINCI_RESOLVE_INSTALLER', canonicalName: 'DaVinci Resolve Installer', category: 'INSTALLER',
    technology: 'DaVinci Resolve', vendor: 'Blackmagic Design', componentRole: 'INSTALLER',
    description: 'Pacote ou executável de instalação identificado como DaVinci Resolve.',
    typicalPurpose: 'Instalar ou atualizar o aplicativo DaVinci Resolve.',
    recognitionRules: [
      condition('NAME', 'MATCHES', '^DaVinci[_ -]?Resolve.*\\.(?:exe|msi|zip)$', 55, 3, 'Nome específico de instalador DaVinci Resolve.'),
      condition('APPLICATION_ID', 'EQUALS', 'davinci-resolve', 35, 4, 'DaVinci Resolve identificado.', { contextual: true }),
      condition('PRODUCT_NAME', 'MATCHES', 'DaVinci Resolve', 70, 1, 'Metadata de produto DaVinci Resolve.'),
      condition('EVIDENCE_CODE', 'EQUALS', 'AUTHENTICODE_VALID', 45, 1, 'Assinatura digital válida.'),
    ], requiredEvidence: ['Nome/aplicativo ou metadata de produto DaVinci Resolve'], supportingEvidence: ['Assinatura válida', 'Contexto da Lixeira preservado separadamente'],
    conflictingEvidence: [condition('PRODUCT_NAME', 'NOT_MATCHES', 'DaVinci Resolve', 45, 1, 'Metadata de produto identifica outro software.')],
    confidencePolicy: { highMinimumScore: 120, mediumMinimumScore: 50, requireContextForHigh: false }, unknowns: [],
  }),
];

export function validateKnowledgeRegistry(registry: readonly KnowledgeEntry[] = builtinKnowledgeRegistry): string[] {
  const errors: string[] = [];
  const keys = new Set<string>();
  for (const entry of registry) {
    const key = `${entry.id}@${entry.version}`;
    if (keys.has(key)) errors.push(`Duplicate knowledge entry ${key}`);
    keys.add(key);
    if (entry.version < 1 || !Number.isInteger(entry.version)) errors.push(`Invalid version for ${entry.id}`);
    if (entry.source !== 'NCL_BUILTIN_KNOWLEDGE') errors.push(`Unsupported runtime source for ${entry.id}`);
    if (entry.recognitionRules.length === 0) errors.push(`No recognition rules for ${entry.id}`);
    if (entry.confidencePolicy.highMinimumScore < entry.confidencePolicy.mediumMinimumScore) errors.push(`Invalid confidence thresholds for ${entry.id}`);
  }
  return errors;
}
