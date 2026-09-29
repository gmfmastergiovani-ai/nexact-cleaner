import type {
  ClassificationConfidence,
  DirectoryAggregation,
  OptimizationFinding,
  OptimizationRecommendation,
  OptimizationSummary,
  RecommendationType,
  RiskLevel,
  SimulationPlan,
  StorageActionKind,
  StorageAnalysis,
  StorageCategory,
} from '../../shared/contracts.js';

export const RECOMMENDATION_RULESET_VERSION = '2026.09.2';

type RuleDecision = {
  type: RecommendationType;
  reason: string;
  evidence: readonly string[];
  confidence: ClassificationConfidence;
  risk: RiskLevel;
  reclaimable: boolean;
  consequence: string;
  suggestedAction: StorageActionKind;
  futureReversibility: OptimizationRecommendation['futureReversibility'];
};

export interface RecommendationRule {
  id: string;
  version: number;
  description: string;
  protectionConstraints: readonly string[];
  matches: (finding: OptimizationFinding) => boolean;
  decide: (finding: OptimizationFinding) => RuleDecision;
}

const normalized = (value: string) => value.replaceAll('/', '\\').replace(/\\+$/g, '').toLocaleLowerCase();
const segments = (value: string) => normalized(value).split('\\').filter(Boolean);
const hasSegment = (finding: OptimizationFinding, values: readonly string[]) =>
  segments(finding.path).some((segment) => values.includes(segment));
const inDownloads = (finding: OptimizationFinding) => hasSegment(finding, ['downloads']);
const isSystemPath = (finding: OptimizationFinding) => {
  const path = normalized(finding.path);
  return /(^|\\)(windows|program files|program files \(x86\)|programdata|boot|recovery|system volume information)(\\|$)/i.test(path)
    || /(^|\\)system32(\\|$)/i.test(path)
    || /^\$recycle\.bin(\\|$)/i.test(path)
    || /\\\$recycle\.bin(\\|$)/i.test(path);
};
const isRecycleBin = (finding: OptimizationFinding) => hasSegment(finding, ['$recycle.bin']);
const isSyncedPath = (finding: OptimizationFinding) => segments(finding.path).some((segment) =>
  /^(onedrive(?:\s+-\s+.+)?|dropbox(?:\s+\(.+\))?|google drive)$/i.test(segment),
);
const isKnownUserTemp = (finding: OptimizationFinding) => {
  const path = normalized(finding.path);
  return /\\appdata\\local\\temp(\\|$)/i.test(path) || /\\users\\[^\\]+\\temp(\\|$)/i.test(path);
};
const isKnownPackageCache = (finding: OptimizationFinding) => {
  const pathSegments = segments(finding.path);
  return pathSegments.some((segment) => ['.npm', '.npm-cache', 'npm-cache', '.pnpm-store'].includes(segment))
    || pathSegments.some((segment, index) => segment === '.yarn' && pathSegments[index + 1] === 'cache')
    || pathSegments.some((segment, index) => segment === '.next' && pathSegments[index + 1] === 'cache')
    || pathSegments.some((segment, index) => segment === 'node_modules' && pathSegments[index + 1] === '.cache');
};
const isNodeModules = (finding: OptimizationFinding) => hasSegment(finding, ['node_modules']);
const isAmbiguousBuildOutput = (finding: OptimizationFinding) => hasSegment(finding, ['dist', 'build', 'bin', 'obj', 'target']);
const protectedCategories: readonly StorageCategory[] = [
  'DOCUMENTS', 'IMAGES', 'VIDEOS', 'AUDIO', 'ARCHIVES', 'INSTALLERS', 'EXECUTABLES', 'DISK_IMAGES', 'DATABASES',
];

const decision = (
  type: RecommendationType,
  reason: string,
  evidence: readonly string[],
  risk: RiskLevel,
  suggestedAction: StorageActionKind,
  overrides: Partial<RuleDecision> = {},
): RuleDecision => ({
  type,
  reason,
  evidence,
  confidence: 'HIGH',
  risk,
  reclaimable: false,
  consequence: 'Nenhuma mudança será feita nesta etapa de prévia.',
  suggestedAction,
  futureReversibility: 'NOT_APPLICABLE',
  ...overrides,
});

/** Ordered, versioned registry: the first matching rule owns the recommendation. */
export const recommendationRuleRegistry: readonly RecommendationRule[] = Object.freeze([
  {
    id: 'protect.recycle-bin', version: 1,
    description: 'Treat the Recycle Bin as information-only and defer to Windows.',
    protectionConstraints: ['Never empty or mutate the Recycle Bin in NCL-04A.'],
    matches: isRecycleBin,
    decide: () => decision('PROTECTED', 'A Lixeira é administrada pelo Windows e exige revisão pelo recurso nativo.', ['segmento $Recycle.Bin'], 'HIGH', 'PROTECT', {
      consequence: 'Intervir diretamente pode contornar a restauração oferecida pelo Windows.',
    }),
  },
  {
    id: 'protect.system-path', version: 1,
    description: 'Protect operating-system and shared application directories.',
    protectionConstraints: ['System locations always take precedence over cleanup signals.'],
    matches: isSystemPath,
    decide: () => decision('PROTECTED', 'O item está em uma área de sistema ou aplicativos compartilhados.', ['caminho protegido do Windows'], 'HIGH', 'PROTECT', {
      consequence: 'Alterações podem comprometer o Windows ou aplicativos instalados.',
    }),
  },
  {
    id: 'protect.synced-path', version: 1,
    description: 'Protect locally synchronized folders before cleanup rules are evaluated.',
    protectionConstraints: ['Local deletion may propagate to the cloud or other devices.'],
    matches: isSyncedPath,
    decide: () => decision('PROTECTED', 'O item está em uma pasta sincronizada e uma exclusão local pode se propagar.', ['segmento conhecido de armazenamento sincronizado'], 'HIGH', 'PROTECT', {
      consequence: 'Use os controles do provedor de nuvem; o NEXACT não considera esse conteúdo elegível para limpeza.',
    }),
  },
  {
    id: 'cleanup.known-user-temp', version: 1,
    description: 'Identify explicit per-user temporary directories.',
    protectionConstraints: ['Require complete analysis and future stale-data revalidation.'],
    matches: isKnownUserTemp,
    decide: () => decision('CLEAN_CANDIDATE', 'Diretório temporário explícito do perfil do usuário.', ['AppData\\Local\\Temp ou Users\\<perfil>\\Temp'], 'LOW', 'CLEAN', {
      reclaimable: true,
      consequence: 'Aplicativos podem recriar arquivos temporários; itens em uso exigem nova validação.',
      futureReversibility: 'NOT_GUARANTEED',
    }),
  },
  {
    id: 'cleanup.known-package-cache', version: 1,
    description: 'Identify only explicitly known package/build-tool cache paths.',
    protectionConstraints: ['Generic cache names do not match; require complete analysis.'],
    matches: isKnownPackageCache,
    decide: () => decision('CLEAN_CANDIDATE', 'Cache explícito de gerenciador de pacotes ou ferramenta de build.', ['padrão de cache conhecido e contextual'], 'LOW', 'CLEAN', {
      reclaimable: true,
      consequence: 'Uma operação futura poderá exigir novo download ou recomputação do cache.',
      futureReversibility: 'RECREATABLE',
    }),
  },
  {
    id: 'optimize.node-modules', version: 1,
    description: 'Identify dependency trees as recreatable, never as automatically disposable.',
    protectionConstraints: ['Require user review and a future manifest/lockfile check.'],
    matches: isNodeModules,
    decide: () => decision('RECREATABLE_CANDIDATE', 'Dependências instaladas podem ser recriadas a partir do manifesto e lockfile do projeto.', ['segmento node_modules', 'recriação depende de manifesto, lockfile e rede'], 'REVIEW', 'OPTIMIZE', {
      reclaimable: true,
      consequence: 'O projeto deixa de executar até que as dependências sejam reinstaladas.',
      futureReversibility: 'RECREATABLE',
    }),
  },
  {
    id: 'review.ambiguous-build-output', version: 1,
    description: 'Do not infer disposability from generic build output names.',
    protectionConstraints: ['Never estimate reclaimability from directory name alone.'],
    matches: isAmbiguousBuildOutput,
    decide: () => decision('INSUFFICIENT_EVIDENCE', 'O nome sugere saída de build, mas também pode conter artefatos únicos ou publicados.', ['segmento dist/build/bin/obj/target sem prova de origem'], 'UNKNOWN', 'IGNORE', {
      confidence: 'LOW',
      consequence: 'É preciso confirmar que o conteúdo é reproduzível antes de qualquer ação.',
    }),
  },
  {
    id: 'review.downloads', version: 1,
    description: 'Recommend organization of Downloads without estimating reclaimable space.',
    protectionConstraints: ['Downloads is never a cleanup signal.'],
    matches: inDownloads,
    decide: () => decision('REVIEW', 'Downloads costuma reunir itens pessoais e instaladores; tamanho não prova descarte.', ['caminho dentro de Downloads'], 'REVIEW', 'REORGANIZE', {
      consequence: 'Revise, organize ou mova manualmente; nenhum byte é considerado recuperável.',
      futureReversibility: 'REVERSIBLE_WITH_BACKUP',
    }),
  },
  {
    id: 'protect.user-data', version: 1,
    description: 'Protect recognized personal, archive, executable, database, and disk-image formats.',
    protectionConstraints: ['Category, extension, size, and age never prove disposability.'],
    matches: (finding: OptimizationFinding) => protectedCategories.includes(finding.category),
    decide: (finding: OptimizationFinding) => decision('PROTECTED', 'A categoria pode representar conteúdo pessoal, instalador, arquivo, banco ou imagem de disco.', [`categoria ${finding.category}`], 'HIGH', 'PROTECT', {
      consequence: 'Tamanho, extensão ou idade não demonstram que o conteúdo é descartável.',
    }),
  },
  {
    id: 'optimize.large-file', version: 1,
    description: 'Suggest review or relocation for large files without claiming reclaimable space.',
    protectionConstraints: ['Large files may be moved only after review; never infer cleanup.'],
    matches: (finding: OptimizationFinding) => finding.kind === 'file' && finding.logicalBytes >= 100 * 1024 ** 2,
    decide: () => decision('OPTIMIZATION_CANDIDATE', 'O arquivo grande pode ser movido ou arquivado após revisão.', ['tamanho igual ou superior a 100 MB'], 'REVIEW', 'MOVE', {
      consequence: 'Mover pode alterar caminhos usados por aplicativos; excluir não é recomendado.',
      futureReversibility: 'REVERSIBLE_WITH_BACKUP',
    }),
  },
  {
    id: 'review.insufficient-evidence', version: 1,
    description: 'Default to unknown when no explicit rule provides sufficient evidence.',
    protectionConstraints: ['Unknown evidence blocks cleanup and simulation selection.'],
    matches: () => true,
    decide: (finding: OptimizationFinding) => decision('INSUFFICIENT_EVIDENCE', 'Não há evidência forte para sugerir limpeza ou otimização automática.', [`classificação ${finding.classificationEvidence}`, `categoria ${finding.category}`], 'UNKNOWN', 'IGNORE', {
      confidence: 'LOW',
      consequence: 'O item permanece apenas informativo e protegido contra seleção operacional.',
    }),
  },
]);

const stableId = (prefix: string, value: string) => {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return `${prefix}-${(hash >>> 0).toString(16).padStart(8, '0')}`;
};

const directoryCategory = (path: string): StorageCategory => {
  const item = { path } as OptimizationFinding;
  if (isKnownUserTemp(item)) return 'TEMPORARY';
  if (isKnownPackageCache(item)) return 'CACHE';
  if (isNodeModules(item) || isAmbiguousBuildOutput(item)) return 'DEVELOPMENT';
  return 'OTHER';
};

export function extractOptimizationFindings(
  analysis: StorageAnalysis | undefined,
  aggregations: readonly DirectoryAggregation[],
): OptimizationFinding[] {
  const findings = new Map<string, OptimizationFinding>();
  const add = (finding: OptimizationFinding) => {
    const key = normalized(finding.path);
    const previous = findings.get(key);
    if (!previous || finding.kind === 'folder' || previous.classificationEvidence === 'DIRECTORY_AGGREGATION' || finding.logicalBytes > previous.logicalBytes) findings.set(key, finding);
  };

  for (const aggregation of aggregations) {
    for (const point of aggregation.criticalPoints) {
      add({
        id: stableId('finding', normalized(point.path)), path: point.path, name: point.name, kind: point.kind,
        logicalBytes: point.logicalBytes, category: point.kind === 'folder' ? directoryCategory(point.path) : 'OTHER',
        context: null, modifiedAt: null, classificationEvidence: 'DIRECTORY_AGGREGATION', confidence: 'MEDIUM',
        complete: point.complete, itemCount: point.files + point.folders,
      });
    }
  }

  if (analysis) {
    const files = [...analysis.largeFiles, ...analysis.categories.flatMap((category) => category.largestFiles)];
    for (const file of files) {
      add({
        id: stableId('finding', normalized(file.path)), path: file.path, name: file.name, kind: 'file',
        logicalBytes: file.logicalBytes, category: file.category, context: file.context, modifiedAt: file.modifiedAt,
        classificationEvidence: file.evidence, confidence: file.confidence,
        complete: analysis.completeness === 'COMPLETE', itemCount: 1,
      });
    }
  }
  return [...findings.values()].sort((left, right) => right.logicalBytes - left.logicalBytes || left.path.localeCompare(right.path));
}

export function recommendOptimization(finding: OptimizationFinding): OptimizationRecommendation {
  const rule = recommendationRuleRegistry.find((candidate) => candidate.matches(finding))!;
  const result = rule.decide(finding);
  const reclaimableBytes = result.reclaimable && finding.complete ? finding.logicalBytes : 'unknown';
  return {
    id: stableId('recommendation', `${finding.id}:${rule.id}:${rule.version}`), findingId: finding.id,
    type: result.type, ruleId: rule.id, ruleVersion: rule.version, reason: result.reason,
    evidence: result.evidence, confidence: result.confidence, risk: result.risk,
    affectedBytes: finding.logicalBytes, reclaimableBytes,
    reclaimability: reclaimableBytes === 'unknown' ? 'UNKNOWN' : 'ESTIMATED', consequence: result.consequence,
    suggestedAction: result.suggestedAction, futureReversibility: result.futureReversibility,
  };
}

export function buildOptimizationRecommendations(findings: readonly OptimizationFinding[]) {
  return findings.map(recommendOptimization);
}

const isSameOrChild = (path: string, parent: string) => {
  const child = normalized(path);
  const root = normalized(parent);
  return child === root || child.startsWith(`${root}\\`);
};

function nonOverlappingPairs(findings: readonly OptimizationFinding[], recommendations: readonly OptimizationRecommendation[]) {
  const byFinding = new Map(findings.map((finding) => [finding.id, finding]));
  const pairs = recommendations.flatMap((recommendation) => {
    const finding = byFinding.get(recommendation.findingId);
    return finding ? [{ finding, recommendation }] : [];
  }).sort((left, right) => segments(left.finding.path).length - segments(right.finding.path).length || right.finding.logicalBytes - left.finding.logicalBytes);
  const accepted: typeof pairs = [];
  for (const pair of pairs) {
    if (!accepted.some((parent) => isSameOrChild(pair.finding.path, parent.finding.path))) accepted.push(pair);
  }
  return accepted;
}

const knownSumOrUnknown = (values: readonly (number | 'unknown')[]): number | 'unknown' =>
  values.some((value) => value === 'unknown') ? 'unknown' : (values as number[]).reduce((total, value) => total + value, 0);

export function summarizeOptimization(findings: readonly OptimizationFinding[], recommendations: readonly OptimizationRecommendation[]): OptimizationSummary {
  const pairs = nonOverlappingPairs(findings, recommendations);
  const lowRisk = pairs.filter(({ recommendation }) => recommendation.type === 'CLEAN_CANDIDATE' && recommendation.risk === 'LOW');
  const recreatable = pairs.filter(({ recommendation }) => recommendation.type === 'RECREATABLE_CANDIDATE');
  return {
    lowRiskBytes: knownSumOrUnknown(lowRisk.map(({ recommendation }) => recommendation.reclaimableBytes)),
    reviewBytes: pairs.filter(({ recommendation }) => recommendation.type === 'REVIEW').reduce((sum, pair) => sum + pair.finding.logicalBytes, 0),
    recreatableBytes: knownSumOrUnknown(recreatable.map(({ recommendation }) => recommendation.reclaimableBytes)),
    organizationBytes: pairs.filter(({ recommendation }) => recommendation.type === 'OPTIMIZATION_CANDIDATE').reduce((sum, pair) => sum + pair.finding.logicalBytes, 0),
    protectedBytes: pairs.filter(({ recommendation }) => ['PROTECTED', 'INSUFFICIENT_EVIDENCE'].includes(recommendation.type)).reduce((sum, pair) => sum + pair.finding.logicalBytes, 0),
    recommendations: recommendations.length,
    reclaimableTotalKnown: lowRisk.every(({ recommendation }) => recommendation.reclaimableBytes !== 'unknown') && recreatable.every(({ recommendation }) => recommendation.reclaimableBytes !== 'unknown'),
  };
}

export function createSimulationPlan(
  findings: readonly OptimizationFinding[],
  recommendations: readonly OptimizationRecommendation[],
  selectedRecommendationIds: readonly string[],
  targetPath: string,
): SimulationPlan {
  const selected = new Set(selectedRecommendationIds);
  const selectedRecommendations = recommendations.filter((recommendation) => selected.has(recommendation.id));
  const byFinding = new Map(findings.map((finding) => [finding.id, finding]));
  const protectedItems: string[] = [];
  const skippedItems: string[] = [];
  const warnings = new Set<string>(['Revalidar existência, tamanho e data imediatamente antes de qualquer execução futura.']);
  const candidates: Array<{ finding: OptimizationFinding; recommendation: OptimizationRecommendation }> = [];
  for (const recommendation of selectedRecommendations) {
    const finding = byFinding.get(recommendation.findingId);
    if (!finding) { skippedItems.push(recommendation.id); continue; }
    if (recommendation.type === 'PROTECTED') { protectedItems.push(finding.path); continue; }
    if (recommendation.type === 'INSUFFICIENT_EVIDENCE') { skippedItems.push(finding.path); continue; }
    candidates.push({ finding, recommendation });
  }
  const accepted = nonOverlappingPairs(candidates.map(({ finding }) => finding), candidates.map(({ recommendation }) => recommendation));
  for (const { finding, recommendation } of accepted) {
    if (recommendation.risk !== 'LOW') warnings.add(`${finding.path}: exige revisão (${recommendation.risk}).`);
  }
  const items = accepted.map(({ finding, recommendation }) => ({
    recommendationId: recommendation.id, findingId: finding.id, path: finding.path,
    expectedLogicalBytes: finding.logicalBytes, expectedModifiedAt: finding.modifiedAt,
    identityEvidence: `${normalized(finding.path)}|${finding.logicalBytes}|${finding.modifiedAt ?? 'unknown-date'}`,
    ruleId: recommendation.ruleId, ruleVersion: recommendation.ruleVersion, risk: recommendation.risk,
    intendedAction: recommendation.suggestedAction, reclaimableBytes: recommendation.reclaimableBytes,
    findingKind: finding.kind, category: finding.category, context: finding.context,
    classificationEvidence: finding.classificationEvidence, confidence: finding.confidence, complete: finding.complete,
  })).sort((left, right) => left.path.localeCompare(right.path));
  const potentialReclaimableBytes = knownSumOrUnknown(items.map((item) => item.reclaimableBytes));
  return {
    id: stableId('simulation', `${normalized(targetPath)}|${items.map((item) => item.recommendationId).join('|')}`),
    mode: 'PREVIEW_ONLY', targetPath, items,
    affectedBytes: items.reduce((sum, item) => sum + item.expectedLogicalBytes, 0),
    potentialReclaimableBytes, warnings: [...warnings], protectedItems, skippedItems, requiresRevalidation: true,
  };
}
