import type {
  FileInspection, InspectionConfidence, Prognosis, PrognosisTherapyResult, Therapy, TherapyAuditEvidence,
  TherapyContextConstraint, TherapyRule,
} from '../../shared/contracts.js';
import { therapyRegistry, validateTherapyRegistry } from './therapy-registry.js';

const confidenceRank: Record<InspectionConfidence, number> = { UNKNOWN: 0, LOW: 1, MEDIUM: 2, HIGH: 3 };
const destructiveRecommendations = new Set<Therapy['recommendation']>(['CLEAN', 'EMPTY_RECYCLE_BIN', 'MOVE']);

function matchesContext(inspection: FileInspection, constraint: TherapyContextConstraint): boolean {
  const locations = new Set([inspection.context.primary, ...inspection.context.knownLocations]);
  if (constraint.locationAny && !constraint.locationAny.some((item) => locations.has(item))) return false;
  if (constraint.locationNone && constraint.locationNone.some((item) => locations.has(item))) return false;
  if (constraint.applicationAny) {
    if (inspection.application === 'unknown' || !constraint.applicationAny.includes(inspection.application.id)) return false;
  }
  if (constraint.protectionAny && !constraint.protectionAny.includes(inspection.protection.state)) return false;
  return true;
}

function auditEvidence(inspection: FileInspection, rule?: TherapyRule, overrideId?: string): TherapyAuditEvidence[] {
  const recognition = inspection.recognition;
  const evidence: TherapyAuditEvidence[] = recognition?.evidence.map((item, index) => ({
    type: 'RECOGNITION_EVIDENCE', code: `RECOGNITION_${index + 1}`, detail: item.description,
  })) ?? [];
  if (rule) {
    evidence.push({ type: 'THERAPY_RULE', code: rule.id, detail: `Regra terapêutica ${rule.id}${overrideId ? `, override ${overrideId}` : ''}.` });
    evidence.push({ type: 'RULE_VERSION', code: `${rule.id}@${rule.version}`, detail: `Versão ${rule.version} do registry terapêutico.` });
  }
  evidence.push({ type: 'CONTEXT', code: `LOCATION_${inspection.context.primary}`, detail: inspection.context.label });
  evidence.push({ type: 'CONFIDENCE', code: `RECOGNITION_${recognition?.confidence ?? 'UNKNOWN'}`, detail: `Confiança de reconhecimento: ${recognition?.confidence ?? 'UNKNOWN'}.` });
  if (inspection.officialKnowledge) {
    for (const claim of inspection.officialKnowledge.claims) {
      evidence.push({ type: 'OFFICIAL_CLAIM', code: claim.id, detail: `${claim.status}: ${claim.statement}` });
    }
    for (const source of inspection.officialKnowledge.sources) {
      evidence.push({ type: 'OFFICIAL_SOURCE', code: source.id, detail: `${source.vendor}: ${source.title}` });
    }
  }
  return evidence;
}

function provenance(inspection: FileInspection): Therapy['provenance'] {
  const official = inspection.officialKnowledge;
  return {
    builtInKnowledge: true,
    officialKnowledgeId: official?.id ?? 'none',
    officialKnowledgeVersion: official?.version ?? 'unknown',
    officialStatus: official?.status ?? 'UNMAPPED',
    claimIds: official?.claims.map((claim) => claim.id) ?? [],
    sourceIds: official?.sources.map((source) => source.id) ?? [],
  };
}

function conservativeResult(inspection: FileInspection, started: number, registryMatchingMs: number, reason: string): PrognosisTherapyResult {
  const evidence = auditEvidence(inspection);
  evidence.push({ type: 'SAFETY_GUARD', code: 'INSUFFICIENT_EVIDENCE_GUARD', detail: reason });
  return {
    prognosis: {
      status: 'INSUFFICIENT_EVIDENCE', impactLevel: 'UNKNOWN', confidence: 'UNKNOWN', consequences: [], recoverability: ['UNKNOWN'],
      dependencies: [], warnings: ['Não há evidência suficiente para recomendar remoção.'], evidence,
      unknowns: ['consequences', 'recoverability', 'dependencies', 'appropriateAction'],
    },
    therapy: {
      recommendation: 'INSUFFICIENT_EVIDENCE', preferredMethod: 'NONE', alternatives: ['KEEP', 'REVIEW'],
      prerequisites: ['Obter identificação técnica e contexto confiáveis antes de decidir qualquer alteração.'],
      warnings: ['Ausência de reconhecimento nunca é motivo para limpeza.'],
      expectedBenefit: { kind: inspection.metadata.logicalSize === 'unknown' ? 'UNKNOWN' : 'SPACE_INVOLVED', bytes: inspection.metadata.logicalSize, description: inspection.metadata.logicalSize === 'unknown' ? 'Espaço envolvido desconhecido.' : 'Tamanho do arquivo envolvido; não representa espaço recuperável confirmado.' },
      reversibility: 'UNKNOWN', confidence: 'UNKNOWN', automationEligibility: 'NOT_AUTOMATABLE',
      directDeleteSafety: 'DIRECT_DELETE_UNKNOWN', requiresUserIntent: true, evidence, ruleId: 'none', ruleVersion: 'unknown',
      provenance: provenance(inspection),
    },
    performance: { registryMatchingMs, contextOverrideMs: 0, totalMs: Math.round((performance.now() - started) * 1_000) / 1_000 },
    execution: 'NOT_EXECUTED',
  };
}

export class PrognosisTherapyEngine {
  constructor(private readonly registry: readonly TherapyRule[] = therapyRegistry) {
    const errors = validateTherapyRegistry(registry);
    if (errors.length > 0) throw new Error(`Invalid therapy registry: ${errors.join('; ')}`);
  }

  evaluate(inspection: FileInspection): PrognosisTherapyResult {
    const started = performance.now();
    const recognition = inspection.recognition;
    const matchingStarted = performance.now();
    const rule = recognition?.knowledgeId === 'unknown' ? undefined : this.registry.find((item) => item.knowledgeId === recognition?.knowledgeId);
    const registryMatchingMs = Math.round((performance.now() - matchingStarted) * 1_000) / 1_000;
    if (!recognition || recognition.status === 'UNKNOWN' || recognition.status === 'AMBIGUOUS' || recognition.confidence === 'LOW') {
      return conservativeResult(inspection, started, registryMatchingMs, 'Recognition ausente, ambíguo ou de baixa confiança.');
    }
    if (!rule) return conservativeResult(inspection, started, registryMatchingMs, 'Nenhuma regra terapêutica versionada corresponde ao conhecimento reconhecido.');
    if (confidenceRank[recognition.confidence] < confidenceRank[rule.requiredRecognitionConfidence]) {
      return conservativeResult(inspection, started, registryMatchingMs, `A regra exige confiança ${rule.requiredRecognitionConfidence}.`);
    }
    if (recognition.evidence.length < rule.minimumRecognitionEvidence || !matchesContext(inspection, rule.contextConstraints)) {
      return conservativeResult(inspection, started, registryMatchingMs, 'Requisitos de evidência ou contexto da regra não foram atendidos.');
    }

    const overrideStarted = performance.now();
    const override = rule.overrides.find((item) => matchesContext(inspection, item.constraints));
    let prognosisTemplate = { ...rule.prognosis, ...(override?.prognosis ?? {}) };
    let therapyTemplate = { ...rule.therapy, ...(override?.therapy ?? {}) };
    const contextOverrideMs = Math.round((performance.now() - overrideStarted) * 1_000) / 1_000;
    const evidence = auditEvidence(inspection, rule, override?.id);

    const protectedContext = inspection.protection.state === 'PROTECTED' || inspection.context.knownLocations.some((item) => item === 'WINDOWS' || item === 'SYSTEM32');
    if (protectedContext && (destructiveRecommendations.has(therapyTemplate.recommendation) || therapyTemplate.directDeleteSafety === 'DIRECT_DELETE_ACCEPTABLE')) {
      therapyTemplate = {
        ...therapyTemplate, recommendation: 'DO_NOT_DELETE_DIRECTLY', preferredMethod: 'NONE', alternatives: ['KEEP', 'REVIEW'],
        directDeleteSafety: 'DIRECT_DELETE_DANGEROUS', automationEligibility: 'NOT_AUTOMATABLE',
        warnings: [...therapyTemplate.warnings, 'Contexto protegido bloqueou orientação destrutiva.'],
      };
      prognosisTemplate = { ...prognosisTemplate, warnings: [...prognosisTemplate.warnings, 'O arquivo está em contexto protegido.'] };
      evidence.push({ type: 'SAFETY_GUARD', code: 'PROTECTED_CONTEXT_GUARD', detail: 'Terapia destrutiva bloqueada por contexto protegido.' });
    }

    const confidence = recognition.conflictingEvidence.length > 0 && recognition.confidence === 'HIGH' ? 'MEDIUM' : recognition.confidence;
    const expectedBenefit: Therapy['expectedBenefit'] = {
      kind: inspection.metadata.logicalSize === 'unknown' ? 'UNKNOWN' : 'SPACE_INVOLVED',
      bytes: inspection.metadata.logicalSize,
      description: inspection.metadata.logicalSize === 'unknown'
        ? 'Espaço envolvido desconhecido.'
        : 'Tamanho do arquivo envolvido; não representa espaço recuperável confirmado.',
    };
    const prognosis: Prognosis = { ...prognosisTemplate, confidence, evidence };
    const therapy: Therapy = {
      ...therapyTemplate, expectedBenefit, confidence, evidence, ruleId: rule.id, ruleVersion: rule.version,
      provenance: provenance(inspection),
    };
    return {
      prognosis, therapy,
      performance: { registryMatchingMs, contextOverrideMs, totalMs: Math.round((performance.now() - started) * 1_000) / 1_000 },
      execution: 'NOT_EXECUTED',
    };
  }
}
