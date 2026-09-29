import type { OfficialKnowledgeEntry, OfficialKnowledgeStatus } from '../../shared/contracts.js';
import { isOfficialUrlAllowed } from './official-domain-policy.js';

const consultedAt = '2026-09-29';
const stableReview = '2027-09-29';
const shortReview = '2027-03-29';

const entries: readonly OfficialKnowledgeEntry[] = [
  {
    id: 'official.wsl-ext4-vhdx', knowledgeId: 'WSL_EXT4_VHDX', version: 1, vendor: 'Microsoft', product: 'Windows Subsystem for Linux', topic: 'Disco virtual ext4 da distribuição', status: 'VERIFIED', verifiedAt: consultedAt, reviewAfter: stableReview, gaps: [],
    claims: [
      { id: 'wsl-vhd-stores-distro', statement: 'O WSL 2 armazena os arquivos de cada distribuição em um VHD ext4 representado no Windows como ext4.vhdx.', sourceIds: ['ms-wsl-disk'], status: 'SUPPORTED' },
      { id: 'wsl-removal-loses-data', statement: 'Remover uma distribuição pelo comando de desregistro exclui todos os dados associados a ela.', sourceIds: ['ms-wsl-faq'], status: 'SUPPORTED' },
    ],
    sources: [
      { id: 'ms-wsl-disk', url: 'https://learn.microsoft.com/en-us/windows/wsl/disk-space', domain: 'learn.microsoft.com', vendor: 'Microsoft', title: 'How to manage WSL disk space', type: 'PRODUCT_DOCUMENTATION', consultedAt, documentDate: 'unknown', evidence: 'A documentação identifica ext4.vhdx como o VHD que armazena os arquivos de uma distribuição WSL 2.', supportedClaimIds: ['wsl-vhd-stores-distro'], status: 'AVAILABLE' },
      { id: 'ms-wsl-faq', url: 'https://learn.microsoft.com/en-us/windows/wsl/faq', domain: 'learn.microsoft.com', vendor: 'Microsoft', title: 'FAQ about Windows Subsystem for Linux', type: 'SUPPORT_ARTICLE', consultedAt, documentDate: 'unknown', evidence: 'A FAQ informa que desregistrar a distribuição remove também seus dados.', supportedClaimIds: ['wsl-removal-loses-data'], status: 'AVAILABLE' },
    ],
  },
  {
    id: 'official.chrome-on-device-model', knowledgeId: 'CHROME_ON_DEVICE_MODEL_WEIGHTS', version: 1, vendor: 'Google', product: 'Google Chrome', topic: 'Pesos de modelos executados no dispositivo', status: 'PARTIALLY_VERIFIED', verifiedAt: consultedAt, reviewAfter: shortReview,
    gaps: ['A documentação pública consultada não associa o nome exato do arquivo weights.bin a uma finalidade única.'],
    claims: [
      { id: 'chrome-model-managed', statement: 'O Chrome baixa, atualiza e pode remover modelos locais usados por APIs de IA integrada.', sourceIds: ['chrome-model-management'], status: 'SUPPORTED' },
      { id: 'chrome-weights-exact-file', statement: 'O arquivo weights.bin reconhecido pertence necessariamente ao modelo integrado descrito.', sourceIds: ['chrome-model-management'], status: 'PARTIALLY_SUPPORTED' },
    ],
    sources: [
      { id: 'chrome-model-management', url: 'https://developer.chrome.com/docs/ai/understand-built-in-model-management', domain: 'developer.chrome.com', vendor: 'Google', title: 'Understand built-in model management in Chrome', type: 'PRODUCT_DOCUMENTATION', consultedAt, documentDate: '2025-10-21', evidence: 'A documentação descreve downloads, atualizações e remoções automáticas de modelos e pesos LoRA, mas não documenta o nome weights.bin.', supportedClaimIds: ['chrome-model-managed', 'chrome-weights-exact-file'], status: 'AVAILABLE' },
    ],
  },
  {
    id: 'official.android-system-image', knowledgeId: 'ANDROID_SYSTEM_IMAGE', version: 1, vendor: 'Google', product: 'Android Emulator', topic: 'Imagem de sistema do emulador', status: 'VERIFIED', verifiedAt: consultedAt, reviewAfter: stableReview, gaps: [],
    claims: [
      { id: 'android-system-image-role', statement: 'system.img é a imagem inicial somente leitura que contém bibliotecas e dados do sistema para a API e variante do AVD.', sourceIds: ['android-emulator-cli'], status: 'SUPPORTED' },
      { id: 'android-system-image-managed', statement: 'Imagens de sistema são instaladas e geridas pelo Device Manager/SDK Manager, e podem ser necessárias para executar AVDs.', sourceIds: ['android-manage-avd'], status: 'SUPPORTED' },
    ],
    sources: [
      { id: 'android-emulator-cli', url: 'https://developer.android.com/studio/run/emulator-commandline', domain: 'developer.android.com', vendor: 'Google', title: 'Start the emulator from the command line', type: 'PRODUCT_DOCUMENTATION', consultedAt, documentDate: 'unknown', evidence: 'A tabela oficial define system.img como a versão inicial somente leitura da imagem do sistema.', supportedClaimIds: ['android-system-image-role'], status: 'AVAILABLE' },
      { id: 'android-manage-avd', url: 'https://developer.android.com/studio/run/managing-avds', domain: 'developer.android.com', vendor: 'Google', title: 'Create and manage virtual devices', type: 'PRODUCT_DOCUMENTATION', consultedAt, documentDate: 'unknown', evidence: 'O Device Manager baixa e associa imagens de sistema aos AVDs.', supportedClaimIds: ['android-system-image-managed'], status: 'AVAILABLE' },
    ],
  },
  {
    id: 'official.windows-recycle-bin', knowledgeId: 'WINDOWS_RECYCLE_BIN_ITEM', version: 1, vendor: 'Microsoft', product: 'Windows', topic: 'Item armazenado na Lixeira', status: 'VERIFIED', verifiedAt: consultedAt, reviewAfter: stableReview, gaps: [],
    claims: [
      { id: 'recycle-bin-restorable', statement: 'Um item ainda presente na Lixeira pode ser restaurado pelo próprio Windows.', sourceIds: ['ms-recycle-restore'], status: 'SUPPORTED' },
      { id: 'recycle-bin-permanent-risk', statement: 'Depois que o item deixa de poder ser restaurado pela Lixeira, a recuperação não é garantida e deve minimizar gravações no disco.', sourceIds: ['ms-file-recovery'], status: 'SUPPORTED' },
    ],
    sources: [
      { id: 'ms-recycle-restore', url: 'https://support.microsoft.com/en-us/journal/restoring-deleted-journal', domain: 'support.microsoft.com', vendor: 'Microsoft', title: 'Restoring Deleted Journal', type: 'SUPPORT_ARTICLE', consultedAt, documentDate: 'unknown', evidence: 'O artigo mostra a restauração de um item excluído pela Lixeira do Windows.', supportedClaimIds: ['recycle-bin-restorable'], status: 'AVAILABLE' },
      { id: 'ms-file-recovery', url: 'https://support.microsoft.com/en-us/windows/experience/backup-recovery/windows-file-recovery', domain: 'support.microsoft.com', vendor: 'Microsoft', title: 'Windows File Recovery', type: 'SUPPORT_ARTICLE', consultedAt, documentDate: 'unknown', evidence: 'A Microsoft descreve recuperação tentativa para arquivos que não podem mais ser restaurados pela Lixeira.', supportedClaimIds: ['recycle-bin-permanent-risk'], status: 'AVAILABLE' },
    ],
  },
  {
    id: 'official.android-avd-snapshot', knowledgeId: 'ANDROID_AVD_SNAPSHOT_RAM', version: 1, vendor: 'Google', product: 'Android Emulator', topic: 'Snapshot de estado do AVD', status: 'VERIFIED', verifiedAt: consultedAt, reviewAfter: stableReview, gaps: [],
    claims: [
      { id: 'avd-snapshot-state', statement: 'Um snapshot preserva o estado do AVD, incluindo sistema, aplicativos e dados do usuário.', sourceIds: ['android-snapshots'], status: 'SUPPORTED' },
      { id: 'avd-snapshot-delete-tool', statement: 'Snapshots devem ser geridos pelo painel de Snapshots; excluí-los remove o estado de retomada, e o AVD pode iniciar por cold boot.', sourceIds: ['android-snapshots'], status: 'SUPPORTED' },
    ],
    sources: [{ id: 'android-snapshots', url: 'https://developer.android.com/studio/run/emulator-snapshots', domain: 'developer.android.com', vendor: 'Google', title: 'Snapshots', type: 'PRODUCT_DOCUMENTATION', consultedAt, documentDate: 'unknown', evidence: 'A documentação define conteúdo, invalidação, cold boot e exclusão pelo painel de Snapshots.', supportedClaimIds: ['avd-snapshot-state', 'avd-snapshot-delete-tool'], status: 'AVAILABLE' }],
  },
  {
    id: 'official.android-avd-userdata', knowledgeId: 'ANDROID_AVD_USERDATA', version: 1, vendor: 'Google', product: 'Android Emulator', topic: 'Dados graváveis do AVD', status: 'VERIFIED', verifiedAt: consultedAt, reviewAfter: stableReview, gaps: [],
    claims: [
      { id: 'avd-userdata-content', statement: 'userdata-qemu.img armazena aplicativos, configurações, bancos de dados e arquivos específicos do usuário e da sessão do AVD.', sourceIds: ['android-emulator-cli'], status: 'SUPPORTED' },
      { id: 'avd-userdata-reset', statement: 'Wipe Data recria os dados do AVD a partir da imagem inicial userdata.img, apagando os dados graváveis atuais.', sourceIds: ['android-emulator-cli', 'android-manage-avd'], status: 'SUPPORTED' },
    ],
    sources: [
      { id: 'android-emulator-cli', url: 'https://developer.android.com/studio/run/emulator-commandline', domain: 'developer.android.com', vendor: 'Google', title: 'Start the emulator from the command line', type: 'PRODUCT_DOCUMENTATION', consultedAt, documentDate: 'unknown', evidence: 'A tabela oficial detalha o conteúdo de userdata-qemu.img e a recriação por wipe-data.', supportedClaimIds: ['avd-userdata-content', 'avd-userdata-reset'], status: 'AVAILABLE' },
      { id: 'android-manage-avd', url: 'https://developer.android.com/studio/run/managing-avds', domain: 'developer.android.com', vendor: 'Google', title: 'Create and manage virtual devices', type: 'PRODUCT_DOCUMENTATION', consultedAt, documentDate: 'unknown', evidence: 'O Device Manager oferece Wipe Data para limpar os dados do emulador.', supportedClaimIds: ['avd-userdata-reset'], status: 'AVAILABLE' },
    ],
  },
  {
    id: 'official.installshield-cache', knowledgeId: 'INSTALLSHIELD_INSTALLATION_CACHE', version: 1, vendor: 'Revenera', product: 'InstallShield', topic: 'Informações locais de instalação e manutenção', status: 'PARTIALLY_VERIFIED', verifiedAt: consultedAt, reviewAfter: shortReview,
    gaps: ['A documentação consultada não confirma que todo arquivo sob Installation Information é removível nem relaciona cada GUID a um produto específico.'],
    claims: [
      { id: 'installshield-maintenance-data', statement: 'Instalações registram informações para permitir modificar, reparar ou desinstalar aplicativos.', sourceIds: ['revenera-maintenance'], status: 'SUPPORTED' },
      { id: 'installshield-cache-delete-impact', statement: 'Excluir diretamente o cache identificado pode prejudicar manutenção, reparo ou desinstalação do produto associado.', sourceIds: ['revenera-maintenance'], status: 'PARTIALLY_SUPPORTED' },
    ],
    sources: [{ id: 'revenera-maintenance', url: 'https://docs.revenera.com/installshield/helplibrary/PrepMaintenanceUninstall.htm', domain: 'docs.revenera.com', vendor: 'Revenera', title: 'Preparing Installations for Maintenance and Uninstallation', type: 'PRODUCT_DOCUMENTATION', consultedAt, documentDate: '2026', evidence: 'A documentação confirma a dependência de informações registradas para manutenção e desinstalação, mas não documenta o arquivo concreto.', supportedClaimIds: ['installshield-maintenance-data', 'installshield-cache-delete-impact'], status: 'AVAILABLE' }],
  },
  {
    id: 'official.capcut-bytebench-cache', knowledgeId: 'CAPCUT_BYTEBENCH_CACHE', version: 1, vendor: 'CapCut', product: 'CapCut Desktop', topic: 'Cache ByteBench', status: 'PARTIALLY_VERIFIED', verifiedAt: consultedAt, reviewAfter: shortReview,
    gaps: ['A documentação pública consultada recomenda limpar cache, mas não descreve o formato ByteBench nem garante que qualquer arquivo específico seja descartável.'],
    claims: [
      { id: 'capcut-cache-clear', statement: 'A documentação de suporte do CapCut recomenda limpar cache para resolver alguns problemas de edição e liberar armazenamento.', sourceIds: ['capcut-cache-help'], status: 'SUPPORTED' },
      { id: 'capcut-bytebench-specific', statement: 'O arquivo ByteBench reconhecido é cache recriável e pode ser excluído diretamente sem afetar projetos.', sourceIds: ['capcut-cache-help'], status: 'PARTIALLY_SUPPORTED' },
    ],
    sources: [{ id: 'capcut-cache-help', url: 'https://www.capcut.com/help/editing-not-match-displayed', domain: 'www.capcut.com', vendor: 'CapCut', title: 'What Should I Do If the Edits Do Not Match the Preview?', type: 'SUPPORT_ARTICLE', consultedAt, documentDate: 'unknown', evidence: 'O suporte descreve limpeza de cache pelo aplicativo, sem documentar ByteBench ou exclusão manual de um arquivo.', supportedClaimIds: ['capcut-cache-clear', 'capcut-bytebench-specific'], status: 'AVAILABLE' }],
  },
  {
    id: 'official.android-ndk-archive', knowledgeId: 'ANDROID_NDK_ARCHIVE', version: 1, vendor: 'Google', product: 'Android NDK', topic: 'Arquivo de distribuição do NDK', status: 'VERIFIED', verifiedAt: consultedAt, reviewAfter: shortReview, gaps: [],
    claims: [
      { id: 'ndk-archive-download', statement: 'O Android NDK para Windows é distribuído oficialmente como arquivo ZIP versionado.', sourceIds: ['android-ndk-downloads'], status: 'SUPPORTED' },
      { id: 'ndk-installed-managed', statement: 'Versões instaladas do NDK ficam sob o diretório android-sdk/ndk e podem ser administradas pelo SDK Manager.', sourceIds: ['android-install-ndk'], status: 'SUPPORTED' },
    ],
    sources: [
      { id: 'android-ndk-downloads', url: 'https://developer.android.com/ndk/downloads', domain: 'developer.android.com', vendor: 'Google', title: 'NDK Downloads', type: 'DOWNLOAD_CATALOG', consultedAt, documentDate: '2026-09-08', evidence: 'O catálogo oficial publica o NDK para Windows como ZIP com versão e checksum.', supportedClaimIds: ['ndk-archive-download'], status: 'AVAILABLE' },
      { id: 'android-install-ndk', url: 'https://developer.android.com/studio/projects/install-ndk', domain: 'developer.android.com', vendor: 'Google', title: 'Install and configure the NDK and CMake', type: 'PRODUCT_DOCUMENTATION', consultedAt, documentDate: 'unknown', evidence: 'A documentação explica instalação lado a lado pelo SDK Manager no diretório do SDK.', supportedClaimIds: ['ndk-installed-managed'], status: 'AVAILABLE' },
    ],
  },
  {
    id: 'official.davinci-installer', knowledgeId: 'DAVINCI_RESOLVE_INSTALLER', version: 1, vendor: 'BlackmagicDesign', product: 'DaVinci Resolve', topic: 'Instalador baixado do DaVinci Resolve', status: 'PARTIALLY_VERIFIED', verifiedAt: consultedAt, reviewAfter: shortReview,
    gaps: ['A documentação oficial consultada não afirma que o instalador baixado é sempre dispensável depois da instalação nem cobre todas as versões atuais.'],
    claims: [
      { id: 'resolve-installer-purpose', statement: 'O executável baixado inicia a instalação ou atualização do DaVinci Resolve.', sourceIds: ['resolve-config-guide'], status: 'SUPPORTED' },
      { id: 'resolve-installer-safe-delete', statement: 'Após instalação bem-sucedida, o instalador pode sempre ser apagado sem afetar reparo, atualização ou reinstalação.', sourceIds: ['resolve-config-guide'], status: 'PARTIALLY_SUPPORTED' },
    ],
    sources: [{ id: 'resolve-config-guide', url: 'https://documents.blackmagicdesign.com/ConfigGuides/DaVinci_Resolve_11_Windows_Config_Guide.pdf', domain: 'documents.blackmagicdesign.com', vendor: 'BlackmagicDesign', title: 'DaVinci Resolve for Windows - Certified Configuration Guide', type: 'TECHNICAL_GUIDE', consultedAt, documentDate: '2014', evidence: 'O guia descreve o executável baixado como entrada do instalador, mas não estabelece política de retenção pós-instalação.', supportedClaimIds: ['resolve-installer-purpose', 'resolve-installer-safe-delete'], status: 'AVAILABLE' }],
  },
];

function effectiveStatus(entry: OfficialKnowledgeEntry, now: Date): OfficialKnowledgeStatus {
  if (entry.status === 'CONFLICTED' || entry.status === 'UNAVAILABLE') return entry.status;
  return new Date(`${entry.reviewAfter}T23:59:59Z`).getTime() < now.getTime() ? 'STALE' : entry.status;
}

function validateEntry(entry: OfficialKnowledgeEntry): string[] {
  const errors: string[] = [];
  const sourceIds = new Set(entry.sources.map((source) => source.id));
  const claimIds = new Set(entry.claims.map((claim) => claim.id));
  if (!entry.id || !entry.knowledgeId || entry.version < 1) errors.push(`${entry.knowledgeId}: invalid identity or version`);
  for (const claim of entry.claims) if (claim.sourceIds.some((id) => !sourceIds.has(id))) errors.push(`${entry.knowledgeId}: claim ${claim.id} has unknown source`);
  for (const source of entry.sources) {
    if (!isOfficialUrlAllowed(source.url, entry.vendor)) errors.push(`${entry.knowledgeId}: source ${source.id} is outside vendor allowlist`);
    if (source.supportedClaimIds.some((id) => !claimIds.has(id))) errors.push(`${entry.knowledgeId}: source ${source.id} has unknown claim`);
  }
  return errors;
}

export class OfficialKnowledgeLibrary {
  private readonly registry = new Map<string, OfficialKnowledgeEntry>();

  constructor(initialEntries: readonly OfficialKnowledgeEntry[] = entries) {
    for (const entry of initialEntries) this.publish(entry);
  }

  publish(entry: OfficialKnowledgeEntry): void {
    const errors = validateEntry(entry);
    if (errors.length > 0) throw new Error(errors.join('; '));
    const current = this.registry.get(entry.knowledgeId);
    if (current && entry.version <= current.version) throw new Error(`Official knowledge version must increase for ${entry.knowledgeId}`);
    this.registry.set(entry.knowledgeId, structuredClone(entry));
  }

  get(knowledgeId: string, now = new Date()): OfficialKnowledgeEntry | undefined {
    const entry = this.registry.get(knowledgeId);
    if (!entry) return undefined;
    return { ...structuredClone(entry), status: effectiveStatus(entry, now) };
  }

  invalidate(knowledgeId: string): boolean {
    const entry = this.registry.get(knowledgeId);
    if (!entry) return false;
    this.registry.set(knowledgeId, { ...entry, status: 'UNAVAILABLE' });
    return true;
  }

  list(now = new Date()): readonly OfficialKnowledgeEntry[] {
    return [...this.registry.keys()].map((id) => this.get(id, now) as OfficialKnowledgeEntry);
  }
}

export const officialKnowledgeEntries = entries;
export const officialKnowledgeLibrary = new OfficialKnowledgeLibrary();
