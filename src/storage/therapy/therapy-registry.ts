import type { Prognosis, Therapy, TherapyRule } from '../../shared/contracts.js';

const prognosis = (
  status: Prognosis['status'], impactLevel: Prognosis['impactLevel'], consequences: string[], recoverability: Prognosis['recoverability'],
  dependencies: string[], warnings: string[] = [], unknowns: string[] = [],
): TherapyRule['prognosis'] => ({ status, impactLevel, consequences, recoverability, dependencies, warnings, unknowns });

const therapy = (
  recommendation: Therapy['recommendation'], preferredMethod: Therapy['preferredMethod'], alternatives: Therapy['alternatives'],
  prerequisites: string[], warnings: string[], reversibility: Therapy['reversibility'], directDeleteSafety: Therapy['directDeleteSafety'],
  requiresUserIntent: boolean, automationEligibility: Therapy['automationEligibility'] = 'GUIDANCE_ONLY',
): TherapyRule['therapy'] => ({ recommendation, preferredMethod, alternatives, prerequisites, warnings, reversibility, directDeleteSafety, requiresUserIntent, automationEligibility });

export const therapyRegistry: readonly TherapyRule[] = [
  {
    id: 'therapy.wsl-ext4-vhdx', version: 1, knowledgeId: 'WSL_EXT4_VHDX', requiredRecognitionConfidence: 'HIGH',
    contextConstraints: { locationAny: ['WSL'] }, minimumRecognitionEvidence: 2,
    prognosis: prognosis('KNOWN', 'CRITICAL', [
      'A exclusão direta pode remover o filesystem Linux armazenado no disco virtual.',
      'A distribuição ou ambiente WSL relacionado pode deixar de iniciar e seus dados podem ser perdidos.',
    ], ['ENVIRONMENT_LOSS_POSSIBLE', 'USER_DATA_LOSS_POSSIBLE'], ['Distribuição ou ambiente WSL associado']),
    therapy: therapy('DO_NOT_DELETE_DIRECTLY', 'WSL_MANAGEMENT', ['KEEP', 'COMPACT', 'REMOVE_VIA_SYSTEM_TOOL'],
      ['Confirmar se a distribuição ou ambiente ainda é necessário.', 'Preservar backup dos dados Linux importantes.'],
      ['Não manipule o VHDX como um arquivo independente.'], 'BACKUP_DEPENDENT', 'DIRECT_DELETE_DANGEROUS', true), overrides: [],
  },
  {
    id: 'therapy.chrome-model-weights', version: 1, knowledgeId: 'CHROME_ON_DEVICE_MODEL_WEIGHTS', requiredRecognitionConfidence: 'HIGH',
    contextConstraints: { applicationAny: ['google-chrome'] }, minimumRecognitionEvidence: 2,
    prognosis: prognosis('CONDITIONAL', 'MODERATE', [
      'A remoção pode fazer o Chrome perder dados do modelo local e precisar obtê-los ou recriá-los novamente.',
      'Não há evidência neste marco de que o arquivo seja um cache descartável independente.',
    ], ['RECREATABLE_WITH_TOOL', 'UNKNOWN'], ['Google Chrome e recurso de modelo local'], ['O comportamento de recuperação depende da versão e configuração do Chrome.'], ['recreationBehavior']),
    therapy: therapy('REVIEW', 'APPLICATION_SETTINGS', ['KEEP', 'REMOVE_VIA_APPLICATION'],
      ['Confirmar se o recurso e o perfil do Chrome ainda são usados.'], ['Não contabilizar o tamanho como espaço recuperável garantido.'],
      'TOOL_DEPENDENT', 'DIRECT_DELETE_UNKNOWN', true), overrides: [],
  },
  {
    id: 'therapy.android-system-image', version: 1, knowledgeId: 'ANDROID_SYSTEM_IMAGE', requiredRecognitionConfidence: 'HIGH',
    contextConstraints: { locationAny: ['ANDROID_SDK'] }, minimumRecognitionEvidence: 2,
    prognosis: prognosis('KNOWN', 'HIGH', [
      'AVDs que dependem desta system image podem deixar de iniciar ou ficar inutilizáveis.',
      'A imagem pode precisar ser baixada novamente para recriar o ambiente.',
    ], ['REINSTALLABLE', 'RECREATABLE_WITH_TOOL'], ['Android SDK', 'AVDs configurados para esta API/system image']),
    therapy: therapy('REMOVE_VIA_SYSTEM_TOOL', 'SDK_MANAGER', ['KEEP'],
      ['Confirmar que nenhum AVD necessário depende desta system image.'], ['Use o Android SDK Manager para manter o estado do SDK consistente.'],
      'TOOL_DEPENDENT', 'DIRECT_DELETE_NOT_RECOMMENDED', true), overrides: [],
  },
  {
    id: 'therapy.recycle-bin-item', version: 1, knowledgeId: 'WINDOWS_RECYCLE_BIN_ITEM', requiredRecognitionConfidence: 'HIGH',
    contextConstraints: { locationAny: ['RECYCLE_BIN'] }, minimumRecognitionEvidence: 1,
    prognosis: prognosis('CONDITIONAL', 'MODERATE', [
      'A remoção permanente elimina a possibilidade normal de restaurar o item pela Lixeira.',
      'O benefício depende de o usuário realmente não precisar recuperar o arquivo.',
    ], ['RECOVERABLE_FROM_RECYCLE_BIN'], ['Lixeira do Windows'], ['A intenção de descarte definitivo precisa ser confirmada.'], ['userRestorationIntent']),
    therapy: therapy('REVIEW', 'RECYCLE_BIN', ['EMPTY_RECYCLE_BIN', 'KEEP'],
      ['Confirmar que o item não precisa ser restaurado.', 'Revisar outros itens antes de esvaziar toda a Lixeira.'],
      ['Esvaziar a Lixeira é uma decisão explícita e permanente.'], 'NOT_GUARANTEED', 'DIRECT_DELETE_NOT_RECOMMENDED', true), overrides: [],
  },
  {
    id: 'therapy.android-avd-snapshot-ram', version: 1, knowledgeId: 'ANDROID_AVD_SNAPSHOT_RAM', requiredRecognitionConfidence: 'HIGH',
    contextConstraints: { locationAny: ['ANDROID_AVD'] }, minimumRecognitionEvidence: 2,
    prognosis: prognosis('KNOWN', 'MODERATE', [
      'A remoção isolada pode invalidar o snapshot ou o Quick Boot relacionado.',
      'O emulador pode precisar recriar o snapshot ou executar um cold boot.',
    ], ['RECREATABLE_WITH_TOOL'], ['Snapshot do Android Virtual Device']),
    therapy: therapy('REMOVE_VIA_APPLICATION', 'AVD_MANAGER', ['RECREATE', 'KEEP'],
      ['Identificar o AVD e snapshot correspondentes.'], ['Trate o snapshot como uma unidade, não como arquivos independentes.'],
      'TOOL_DEPENDENT', 'DIRECT_DELETE_NOT_RECOMMENDED', true), overrides: [],
  },
  {
    id: 'therapy.android-avd-userdata', version: 1, knowledgeId: 'ANDROID_AVD_USERDATA', requiredRecognitionConfidence: 'HIGH',
    contextConstraints: { locationAny: ['ANDROID_AVD'] }, minimumRecognitionEvidence: 2,
    prognosis: prognosis('KNOWN', 'HIGH', [
      'O arquivo contém dados persistentes do dispositivo virtual.',
      'A exclusão pode remover aplicativos, configurações, bancos e outros dados armazenados no AVD.',
    ], ['USER_DATA_LOSS_POSSIBLE'], ['Android Virtual Device associado']),
    therapy: therapy('DO_NOT_DELETE_DIRECTLY', 'AVD_MANAGER', ['KEEP', 'RECREATE'],
      ['Confirmar se o objetivo é resetar ou remover deliberadamente o dispositivo virtual.', 'Preservar dados necessários antes de wipe/reset.'],
      ['Use os mecanismos de wipe, reset ou remoção do AVD Manager.'], 'BACKUP_DEPENDENT', 'DIRECT_DELETE_DANGEROUS', true), overrides: [],
  },
  {
    id: 'therapy.installshield-cache', version: 1, knowledgeId: 'INSTALLSHIELD_INSTALLATION_CACHE', requiredRecognitionConfidence: 'HIGH',
    contextConstraints: { locationAny: ['PROGRAM_FILES_X86'] }, minimumRecognitionEvidence: 1,
    prognosis: prognosis('KNOWN', 'HIGH', [
      'A remoção manual pode prejudicar operações de repair, modify ou uninstall do aplicativo relacionado.',
    ], ['REINSTALLABLE', 'UNKNOWN'], ['Instalação registrada pelo InstallShield']),
    therapy: therapy('KEEP', 'UNINSTALLER', ['UNINSTALL'],
      ['Se o objetivo for remover o software, identificar o aplicativo relacionado e usar seu desinstalador.'],
      ['Não remova manualmente o cache de instalação.'], 'TOOL_DEPENDENT', 'DIRECT_DELETE_NOT_RECOMMENDED', true), overrides: [],
  },
  {
    id: 'therapy.capcut-bytebench-cache', version: 1, knowledgeId: 'CAPCUT_BYTEBENCH_CACHE', requiredRecognitionConfidence: 'HIGH',
    contextConstraints: { applicationAny: ['capcut'] }, minimumRecognitionEvidence: 2,
    prognosis: prognosis('CONDITIONAL', 'LOW', [
      'O artefato aparenta ser cache ou resultado de benchmark e pode ser recriado pelo CapCut.',
      'A remoção direta ainda não possui validação específica neste marco.',
    ], ['EASILY_RECREATABLE', 'UNKNOWN'], ['CapCut'], ['Cache não significa autorização automática de exclusão.'], ['applicationCleanupBehavior']),
    therapy: therapy('REMOVE_VIA_APPLICATION', 'APPLICATION_SETTINGS', ['KEEP', 'REVIEW'],
      ['Verificar se o CapCut oferece limpeza de cache nas configurações.'], ['Não foi adicionada nenhuma automação ou allowlist para este arquivo.'],
      'TOOL_DEPENDENT', 'DIRECT_DELETE_NOT_RECOMMENDED', true), overrides: [],
  },
  {
    id: 'therapy.android-ndk-archive', version: 1, knowledgeId: 'ANDROID_NDK_ARCHIVE', requiredRecognitionConfidence: 'MEDIUM',
    contextConstraints: {}, minimumRecognitionEvidence: 1,
    prognosis: prognosis('CONDITIONAL', 'LOW', [
      'Remover o ZIP não remove automaticamente uma instalação do NDK já extraída.',
      'O pacote precisará ser baixado novamente se ainda for necessário.',
    ], ['REINSTALLABLE'], [], ['Não há evidência de que uma instalação ativa dependa do ZIP.'], ['userNeedForPackage']),
    therapy: therapy('REVIEW', 'MANUAL_REVIEW', ['KEEP', 'ARCHIVE', 'MOVE'],
      ['Confirmar se esta versão do pacote ainda será usada.'], ['Distinguir o arquivo baixado de um diretório NDK instalado.'],
      'NOT_GUARANTEED', 'DIRECT_DELETE_UNKNOWN', true),
    overrides: [{
      id: 'downloads-package', constraints: { locationAny: ['DOWNLOADS'] },
      therapy: { alternatives: ['KEEP', 'CLEAN', 'ARCHIVE', 'MOVE'], directDeleteSafety: 'DIRECT_DELETE_ACCEPTABLE', preferredMethod: 'MANUAL_REVIEW' },
    }],
  },
  {
    id: 'therapy.davinci-installer', version: 1, knowledgeId: 'DAVINCI_RESOLVE_INSTALLER', requiredRecognitionConfidence: 'MEDIUM',
    contextConstraints: {}, minimumRecognitionEvidence: 1,
    prognosis: prognosis('CONDITIONAL', 'LOW', [
      'O instalador não é a aplicação instalada, mas pode ser necessário para reinstalação ou manutenção futura.',
    ], ['REINSTALLABLE'], [], [], ['userNeedForInstaller']),
    therapy: therapy('REVIEW', 'MANUAL_REVIEW', ['KEEP', 'ARCHIVE', 'MOVE'],
      ['Confirmar se o instalador ainda será necessário.'], ['Não confundir o pacote com a instalação ativa do DaVinci Resolve.'],
      'NOT_GUARANTEED', 'DIRECT_DELETE_UNKNOWN', true),
    overrides: [{
      id: 'recycle-bin-installer', constraints: { locationAny: ['RECYCLE_BIN'] },
      prognosis: { impactLevel: 'MODERATE', warnings: ['A remoção permanente impede restaurar normalmente o instalador pela Lixeira.'], recoverability: ['RECOVERABLE_FROM_RECYCLE_BIN', 'REINSTALLABLE'] },
      therapy: { recommendation: 'REVIEW', preferredMethod: 'RECYCLE_BIN', alternatives: ['EMPTY_RECYCLE_BIN', 'KEEP'], directDeleteSafety: 'DIRECT_DELETE_NOT_RECOMMENDED' },
    }],
  },
];

export function validateTherapyRegistry(registry: readonly TherapyRule[] = therapyRegistry): string[] {
  const errors: string[] = [];
  const keys = new Set<string>();
  for (const rule of registry) {
    const key = `${rule.id}@${rule.version}`;
    if (keys.has(key)) errors.push(`Duplicate therapy rule ${key}`);
    keys.add(key);
    if (!Number.isInteger(rule.version) || rule.version < 1) errors.push(`Invalid version for ${rule.id}`);
    if (rule.minimumRecognitionEvidence < 1) errors.push(`Invalid evidence requirement for ${rule.id}`);
    if (rule.therapy.automationEligibility === 'ALREADY_ALLOWLISTED') errors.push(`NCL-08C cannot add allowlisted automation: ${rule.id}`);
    if (rule.therapy.preferredMethod === 'DELETE_FILE') errors.push(`NCL-08C cannot recommend direct execution: ${rule.id}`);
  }
  return errors;
}

