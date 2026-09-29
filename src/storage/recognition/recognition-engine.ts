import type {
  FileInspection, InspectionConfidence, KnowledgeEntry, RecognitionCondition, RecognitionResult,
  WeightedRecognitionEvidence,
} from '../../shared/contracts.js';
import { builtinKnowledgeRegistry, validateKnowledgeRegistry } from './knowledge-registry.js';

interface EvaluatedCandidate {
  entry: KnowledgeEntry;
  evidence: WeightedRecognitionEvidence[];
  conflictingEvidence: WeightedRecognitionEvidence[];
  missingRequired: RecognitionCondition[];
  score: number;
  contextual: boolean;
  confidence: InspectionConfidence;
}

const confidenceRank: Record<InspectionConfidence, number> = { HIGH: 3, MEDIUM: 2, LOW: 1, UNKNOWN: 0 };
const normalized = (value: string) => value.replaceAll('/', '\\');

function valuesFor(inspection: FileInspection, field: RecognitionCondition['field']): string[] {
  switch (field) {
    case 'NAME': return [inspection.identity.name];
    case 'PATH': return [normalized(inspection.identity.fullPath)];
    case 'EXTENSION': return inspection.identity.extension === 'unknown' ? [] : [inspection.identity.extension];
    case 'CONTEXT': return [...new Set([inspection.context.primary, ...inspection.context.knownLocations])];
    case 'APPLICATION_ID': return inspection.application === 'unknown' ? [] : [inspection.application.id];
    case 'CATEGORY': return inspection.metadata.storageCategory === 'unknown' ? [] : [inspection.metadata.storageCategory];
    case 'PRODUCT_NAME': return inspection.metadata.productName === 'unknown' ? [] : [inspection.metadata.productName];
    case 'EVIDENCE_CODE': return inspection.evidence.map((item) => item.code);
  }
}

function conditionMatches(condition: RecognitionCondition, values: readonly string[]): boolean {
  if (values.length === 0) return false;
  switch (condition.operator) {
    case 'EQUALS': return values.some((value) => value.localeCompare(condition.value, undefined, { sensitivity: 'accent' }) === 0);
    case 'INCLUDES': return values.some((value) => value.toLocaleLowerCase().includes(condition.value.toLocaleLowerCase()));
    case 'MATCHES': return values.some((value) => new RegExp(condition.value, 'i').test(value));
    case 'NOT_MATCHES': return values.every((value) => !new RegExp(condition.value, 'i').test(value));
  }
}

const weighted = (condition: RecognitionCondition, value: string, conflict = false): WeightedRecognitionEvidence => ({
  field: condition.field,
  hierarchy: condition.hierarchy,
  weight: conflict ? -condition.weight : condition.weight,
  description: condition.description,
  value,
});

function confidenceFor(candidate: Omit<EvaluatedCandidate, 'confidence'>): InspectionConfidence {
  const policy = candidate.entry.confidencePolicy;
  const highAllowed = candidate.missingRequired.length === 0
    && candidate.conflictingEvidence.length === 0
    && (!policy.requireContextForHigh || candidate.contextual);
  if (highAllowed && candidate.score >= policy.highMinimumScore) return 'HIGH';
  if (candidate.missingRequired.length === 0 && candidate.score >= policy.mediumMinimumScore) return 'MEDIUM';
  return 'LOW';
}

const emptyResult = (inspection: FileInspection, performance: RecognitionResult['performance']): RecognitionResult => ({
  knowledgeId: 'unknown', knowledgeVersion: 'unknown', candidateKnowledgeIds: [], canonicalName: 'Arquivo não reconhecido',
  description: 'As evidências locais atuais não são suficientes para uma identificação técnica.',
  technology: 'unknown', vendor: 'unknown', category: 'UNKNOWN', componentRole: 'UNKNOWN', typicalPurpose: 'unknown',
  evidence: [], conflictingEvidence: [], confidence: 'UNKNOWN', status: 'UNKNOWN',
  contexts: {
    application: inspection.application,
    location: { id: inspection.context.primary, label: inspection.context.label },
    state: inspection.metadata.cloudLocalState,
  },
  unknowns: ['technicalIdentity', 'technology', 'vendor', 'componentRole', 'typicalPurpose'],
  performance, recommendation: 'NOT_PROVIDED',
});

export class RecognitionEngine {
  constructor(private readonly registry: readonly KnowledgeEntry[] = builtinKnowledgeRegistry) {
    const errors = validateKnowledgeRegistry(registry);
    if (errors.length > 0) throw new Error(`Invalid knowledge registry: ${errors.join('; ')}`);
  }

  recognize(inspection: FileInspection): RecognitionResult {
    const started = performance.now();
    const matchingStarted = performance.now();
    const matched = this.registry.map((entry) => {
      const ruleMatches = entry.recognitionRules.map((rule) => {
        const values = valuesFor(inspection, rule.field);
        return { rule, values, matches: conditionMatches(rule, values) };
      });
      const conflictMatches = entry.conflictingEvidence.map((rule) => {
        const values = valuesFor(inspection, rule.field);
        return { rule, values, matches: conditionMatches(rule, values) };
      });
      return { entry, ruleMatches, conflictMatches };
    });
    const registryMatchingMs = Math.round((performance.now() - matchingStarted) * 1_000) / 1_000;
    const evaluationStarted = performance.now();
    const candidates: EvaluatedCandidate[] = [];

    for (const match of matched) {
      const positive = match.ruleMatches.filter((item) => item.matches);
      const requiredMatched = positive.some((item) => item.rule.required);
      const strongAnchor = positive.some((item) => item.rule.hierarchy <= 4 && item.rule.field !== 'EVIDENCE_CODE');
      if (!requiredMatched && !strongAnchor) continue;
      const evidence = positive.map((item) => weighted(item.rule, item.values.join(', ')));
      const conflictingEvidence = match.conflictMatches.filter((item) => item.matches).map((item) => weighted(item.rule, item.values.join(', '), true));
      const missingRequired = match.ruleMatches.filter((item) => item.rule.required && !item.matches).map((item) => item.rule);
      const score = Math.max(0, evidence.reduce((sum, item) => sum + item.weight, 0) + conflictingEvidence.reduce((sum, item) => sum + item.weight, 0));
      const contextual = positive.some((item) => item.rule.contextual);
      const base = { entry: match.entry, evidence, conflictingEvidence, missingRequired, score, contextual };
      candidates.push({ ...base, confidence: confidenceFor(base) });
    }

    const evidenceEvaluationMs = Math.round((performance.now() - evaluationStarted) * 1_000) / 1_000;
    const perf = (): RecognitionResult['performance'] => ({
      registryMatchingMs, evidenceEvaluationMs,
      totalMs: Math.round((performance.now() - started) * 1_000) / 1_000,
    });
    if (candidates.length === 0) return emptyResult(inspection, perf());

    const technicalCandidates = candidates.filter((candidate) => candidate.entry.category !== 'RECYCLE_BIN_ITEM' && confidenceRank[candidate.confidence] >= confidenceRank.MEDIUM);
    const selectable = technicalCandidates.length > 0 ? technicalCandidates : candidates;
    selectable.sort((left, right) => confidenceRank[right.confidence] - confidenceRank[left.confidence] || right.score - left.score || left.entry.id.localeCompare(right.entry.id));
    const selected = selectable[0];
    const runnerUp = selectable[1];
    let confidence = selected.confidence;
    const conflicts = [...selected.conflictingEvidence];
    if (runnerUp && confidenceRank[runnerUp.confidence] === confidenceRank[selected.confidence] && Math.abs(runnerUp.score - selected.score) < 10) {
      confidence = 'LOW';
      conflicts.push({ field: 'EVIDENCE_CODE', hierarchy: 6, weight: -10, description: `Também compatível com ${runnerUp.entry.canonicalName}.`, value: runnerUp.entry.id });
    }
    const status = confidence === 'HIGH' ? 'RECOGNIZED' : confidence === 'MEDIUM' ? 'PROBABLE' : 'AMBIGUOUS';
    const ambiguous = status === 'AMBIGUOUS';
    return {
      knowledgeId: ambiguous ? 'unknown' : selected.entry.id,
      knowledgeVersion: ambiguous ? 'unknown' : selected.entry.version,
      candidateKnowledgeIds: [...new Set(selectable.map((candidate) => candidate.entry.id))],
      canonicalName: ambiguous ? 'Identidade técnica ambígua' : selected.entry.canonicalName,
      description: ambiguous ? 'Há sinais compatíveis com conhecimento registrado, mas faltam evidências para afirmar a identidade técnica.' : selected.entry.description,
      technology: ambiguous ? 'unknown' : selected.entry.technology,
      vendor: ambiguous ? 'unknown' : selected.entry.vendor,
      category: ambiguous ? 'UNKNOWN' : selected.entry.category,
      componentRole: ambiguous ? 'UNKNOWN' : selected.entry.componentRole,
      typicalPurpose: ambiguous ? 'unknown' : selected.entry.typicalPurpose,
      evidence: selected.evidence, conflictingEvidence: conflicts, confidence, status,
      contexts: {
        application: inspection.application,
        location: { id: inspection.context.primary, label: inspection.context.label },
        state: inspection.metadata.cloudLocalState,
      },
      unknowns: [...(ambiguous ? ['technicalIdentity'] : []), ...selected.entry.unknowns, ...selected.missingRequired.map((item) => `missing:${item.description}`)],
      performance: perf(), recommendation: 'NOT_PROVIDED',
    };
  }
}
