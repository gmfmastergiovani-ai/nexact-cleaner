import type { SimulationPlanItem } from '../../shared/contracts.js';
import { executionAllowlist } from '../cleanup/execution-allowlist.js';

export const removalMethods = {
  RECYCLE_BIN: {
    reversibility: 'CONDITIONAL',
    requirements: 'Lixeira comprovadamente disponível, sem fallback, com identificação do item',
    risk: 'Retenção e disponibilidade dependem do Windows e do usuário',
    limitation: 'Volume, configuração, quota e tamanho podem impedir reciclagem',
    confirmation: 'SPECIFIC',
    storageImpact: 'Sem liberação física presumida',
    recoverySupport: 'WINDOWS_CONDITIONAL',
    eligibility: 'Volume local fixo com suporte e capacidade para este item',
  },
  QUARANTINE_SAME_VOLUME: {
    reversibility: 'CONDITIONAL',
    requirements: 'Raiz controlada e rename no mesmo filesystem sem sobrescrita',
    risk: 'Interrupção, substituição de caminho e perda do volume',
    limitation: 'Mesmo domínio de falha da origem',
    confirmation: 'SPECIFIC',
    storageImpact: 'Espaço físico não liberado pela movimentação',
    recoverySupport: 'NCL_VERIFIED_COPY',
    eligibility: 'Mesmo volume identificado, com identidade e metadados verificáveis',
  },
  QUARANTINE_OTHER_VOLUME: {
    reversibility: 'CONDITIONAL',
    requirements: 'Cópia restaurável, SHA-256, journal durável e revalidação da origem',
    risk: 'Falhas independentes nos dois volumes, falta de espaço e cópia parcial',
    limitation: 'Transferência entre volumes sem atomicidade conjunta',
    confirmation: 'SPECIFIC',
    storageImpact: 'Destinos e origem têm medições independentes',
    recoverySupport: 'NCL_VERIFIED_COPY',
    eligibility: 'Volumes locais fixos distintos e reserva conhecida cobrindo o pico estimado',
  },
  PERMANENT_DELETE: {
    reversibility: 'NONE',
    requirements: 'Pedido explícito, justificativa, aviso, confirmação, revalidação e auditoria',
    risk: 'Perda irreversível para o NCL',
    limitation: 'Fora da preferência reversível e sem fallback',
    confirmation: 'IRREVERSIBLE_SPECIFIC',
    storageImpact: 'Liberação física depende de atribuição verificável',
    recoverySupport: 'NONE',
    eligibility: 'Regra exata da allowlist, Therapy compatível e intenção permanente específica',
  },
  SKIP: {
    reversibility: 'NOT_APPLICABLE',
    requirements: 'Nenhum',
    risk: 'Arquivo permanece no local atual',
    limitation: 'Sem intervenção sobre o item',
    confirmation: 'NONE',
    storageImpact: 'Sem alteração',
    recoverySupport: 'NOT_APPLICABLE',
    eligibility: 'Pedido de ignorar ou bloqueio/ausência de evidência',
  },
} as const;

export type RemovalMethod = keyof typeof removalMethods;
export type RecoveryMethod = Exclude<RemovalMethod, 'SKIP'>;
export type QuarantineMethod = 'QUARANTINE_SAME_VOLUME' | 'QUARANTINE_OTHER_VOLUME';
type Evidence = 'VERIFIED' | 'BLOCKED' | 'UNKNOWN';
type ReversibleMethod = Exclude<RecoveryMethod, 'PERMANENT_DELETE'>;
const reversiblePreference: readonly ReversibleMethod[] = [
  'QUARANTINE_SAME_VOLUME', 'RECYCLE_BIN', 'QUARANTINE_OTHER_VOLUME',
];

export interface RecoveryCandidate {
  readonly item: Pick<SimulationPlanItem, 'risk' | 'ruleId' | 'ruleVersion' | 'findingKind' | 'complete' | 'intendedAction'>;
  // Internal evidence from a future deterministic Therapy and local platform boundary.
  readonly therapy: { readonly status: Evidence; readonly allowedMethods: readonly RecoveryMethod[] };
  readonly source: {
    readonly pathSafety: 'VERIFIED_UNPROTECTED' | 'PROTECTED' | 'UNKNOWN';
    readonly quarantineMembership: 'OUTSIDE' | 'INSIDE' | 'UNKNOWN';
    readonly cloud: 'VERIFIED_UNSYNCED' | 'SYNCED' | 'CLOUD_ONLY' | 'PARTIAL' | 'UNKNOWN';
    readonly reparseChain: 'CLEAR' | 'PRESENT' | 'UNKNOWN';
    readonly access: Evidence;
    readonly freshIdentity: Evidence;
    readonly fileProfile: 'SUPPORTED_REGULAR_FILE' | 'UNSUPPORTED' | 'UNKNOWN';
    readonly volume: { readonly id: string; readonly kind: 'LOCAL_FIXED' | 'REMOVABLE' | 'NETWORK' | 'UNKNOWN' };
  };
  readonly killSwitch: 'OPEN' | 'CLOSED' | 'UNKNOWN';
  readonly auditReadiness: Evidence;
  readonly quarantine?: {
    readonly volumeId: string;
    readonly root: Evidence;
    readonly access: Evidence;
    readonly volumeKind: 'LOCAL_FIXED' | 'UNSUPPORTED' | 'UNKNOWN';
    readonly availableBytes: number | 'unknown';
    readonly requiredBytes: number | 'unknown';
    readonly sameVolumeRename: Evidence;
    readonly contentVerification: Evidence;
    readonly restoreCapability: Evidence;
    readonly journalReadiness: Evidence;
  };
  readonly recycleBin?: {
    readonly supportForItem: Evidence;
    readonly noPermanentFallback: Evidence;
    readonly trackedRestoreCapability: Evidence;
    readonly journalReadiness: Evidence;
  };
}

export type RecoveryIntent =
  | { readonly method: Exclude<RemovalMethod, 'PERMANENT_DELETE'> | 'PREFER_REVERSIBLE' }
  | {
    readonly method: 'PERMANENT_DELETE';
    readonly justification: string;
    readonly warningAcknowledged: boolean;
    readonly specificConfirmation: boolean;
    readonly revalidation: Evidence;
    readonly explicitEligibility: Evidence;
  };

export type RecoveryDecision =
  | { readonly mode: 'PREVIEW_ONLY'; readonly method: RecoveryMethod; readonly reason: 'ELIGIBLE_FOR_PREVIEW' }
  | {
    readonly mode: 'PREVIEW_ONLY';
    readonly method: 'SKIP';
    readonly reason: 'USER_SKIP' | 'SCOPE_OR_RISK' | 'SAFETY_EVIDENCE' | 'METHOD_UNAVAILABLE' | 'PERMANENT_REQUIREMENTS';
  };

function skip(reason: Extract<RecoveryDecision, { method: 'SKIP' }>['reason']): RecoveryDecision {
  return { mode: 'PREVIEW_ONLY', method: 'SKIP', reason };
}

function reversibleAvailable(candidate: RecoveryCandidate, method: ReversibleMethod): boolean {
  if (!candidate.therapy.allowedMethods.includes(method)) return false;
  if (method === 'RECYCLE_BIN') {
    return candidate.recycleBin?.supportForItem === 'VERIFIED'
      && candidate.recycleBin.noPermanentFallback === 'VERIFIED'
      && candidate.recycleBin.trackedRestoreCapability === 'VERIFIED'
      && candidate.recycleBin.journalReadiness === 'VERIFIED';
  }
  const { quarantine, source } = candidate;
  if (quarantine?.root !== 'VERIFIED' || quarantine.access !== 'VERIFIED'
    || quarantine.volumeKind !== 'LOCAL_FIXED' || !quarantine.volumeId?.trim()
    || quarantine.restoreCapability !== 'VERIFIED' || quarantine.journalReadiness !== 'VERIFIED'
    || !isNonNegativeBytes(quarantine.availableBytes)
    || !isNonNegativeBytes(quarantine.requiredBytes) || quarantine.requiredBytes === 0
    || quarantine.availableBytes < quarantine.requiredBytes) return false;
  if (method === 'QUARANTINE_SAME_VOLUME') {
    return quarantine.volumeId === source.volume.id && quarantine.sameVolumeRename === 'VERIFIED';
  }
  return quarantine.volumeId !== source.volume.id && quarantine.contentVerification === 'VERIFIED';
}

export function isNonNegativeBytes(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function planRecovery(candidate: RecoveryCandidate, intent: RecoveryIntent = { method: 'PREFER_REVERSIBLE' }): RecoveryDecision {
  if (intent.method === 'SKIP') return skip('USER_SKIP');
  const { item, source, therapy } = candidate;
  const allowed = executionAllowlist.some((rule) => rule.ruleId === item.ruleId
    && rule.ruleVersion === item.ruleVersion && rule.allowedRisk === item.risk && rule.fileOnly && item.findingKind === 'file');
  if (!allowed || item.complete !== true || item.intendedAction !== 'CLEAN' || therapy.status !== 'VERIFIED') {
    return skip('SCOPE_OR_RISK');
  }
  if (source.pathSafety !== 'VERIFIED_UNPROTECTED' || source.quarantineMembership !== 'OUTSIDE'
    || source.cloud !== 'VERIFIED_UNSYNCED' || source.reparseChain !== 'CLEAR' || source.access !== 'VERIFIED'
    || source.freshIdentity !== 'VERIFIED' || source.fileProfile !== 'SUPPORTED_REGULAR_FILE'
    || source.volume.kind !== 'LOCAL_FIXED' || !source.volume.id?.trim()
    || candidate.killSwitch !== 'OPEN' || candidate.auditReadiness !== 'VERIFIED') return skip('SAFETY_EVIDENCE');

  if (intent.method === 'PERMANENT_DELETE') {
    if (!therapy.allowedMethods.includes(intent.method) || intent.explicitEligibility !== 'VERIFIED'
      || !intent.justification?.trim() || intent.warningAcknowledged !== true
      || intent.specificConfirmation !== true || intent.revalidation !== 'VERIFIED') return skip('PERMANENT_REQUIREMENTS');
    return { mode: 'PREVIEW_ONLY', method: intent.method, reason: 'ELIGIBLE_FOR_PREVIEW' };
  }
  const method = reversiblePreference.find((choice) =>
    (intent.method === 'PREFER_REVERSIBLE' || intent.method === choice) && reversibleAvailable(candidate, choice),
  );
  return method ? { mode: 'PREVIEW_ONLY', method, reason: 'ELIGIBLE_FOR_PREVIEW' } : skip('METHOD_UNAVAILABLE');
}
