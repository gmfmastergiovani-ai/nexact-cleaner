export const storageCategories = [
  'DOCUMENTS',
  'IMAGES',
  'VIDEOS',
  'AUDIO',
  'ARCHIVES',
  'INSTALLERS',
  'TEMPORARY',
  'CACHE',
  'DEVELOPMENT',
  'EXECUTABLES',
  'DISK_IMAGES',
  'DATABASES',
  'OTHER',
] as const;

export type StorageCategory = (typeof storageCategories)[number];
export type RiskLevel = 'LOW' | 'REVIEW' | 'HIGH' | 'UNKNOWN';
export type KnownOrUnknown = number | 'unknown';
export type StorageItemKind = 'volume' | 'folder' | 'file';
export type StorageTargetKind =
  | 'VOLUME'
  | 'FOLDER'
  | 'REMOVABLE'
  | 'SYNCED_LOCAL'
  | 'NETWORK'
  | 'CLOUD';
export type StorageMedium = 'SSD' | 'HDD' | 'FLASH' | 'NETWORK' | 'CLOUD' | 'UNKNOWN';
export type StorageAvailability = 'LOCAL' | 'CLOUD_ONLY' | 'PARTIAL' | 'UNKNOWN';
export type ScanStatus = 'COMPLETED' | 'CANCELLED';
export type AnalysisCompleteness = 'COMPLETE' | 'PARTIAL';
export type HotspotCriticality = 'NORMAL' | 'RELEVANT' | 'HIGH_CONSUMPTION' | 'DOMINANT' | 'UNDETERMINED';
export type SystemContext = 'SYSTEM_FOLDER' | 'PROTECTED_FOLDER' | 'NONE';
export type ClassificationConfidence = 'HIGH' | 'MEDIUM' | 'LOW';
export type ClassificationEvidence =
  | 'EXTENSION_MATCH'
  | 'KNOWN_DEVELOPMENT_PATH'
  | 'KNOWN_CACHE_PATH'
  | 'KNOWN_TEMPORARY_PATH'
  | 'NO_EXTENSION'
  | 'UNKNOWN_EXTENSION';
export type ClassificationRuleOrigin = 'EXTENSION_REGISTRY' | 'CONTEXT_RULE' | 'FALLBACK';
export type InspectionConfidence = 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';
export type InspectionEvidenceType =
  | 'FILE_METADATA'
  | 'PATH_CONTEXT'
  | 'EXTENSION'
  | 'DIGITAL_SIGNATURE'
  | 'VERSION_RESOURCE'
  | 'INSTALLED_APPLICATION'
  | 'STORAGE_CLASSIFICATION'
  | 'KNOWN_LOCATION'
  | 'KNOWN_PATTERN'
  | 'OFFICIAL_DOCUMENTATION'
  | 'WEB_RESEARCH'
  | 'AI_INTERPRETATION';
export type FileContextId =
  | 'RECYCLE_BIN'
  | 'WINDOWS'
  | 'SYSTEM32'
  | 'PROGRAM_FILES'
  | 'PROGRAM_FILES_X86'
  | 'PROGRAM_DATA'
  | 'USER_PROFILE'
  | 'DESKTOP'
  | 'DOCUMENTS'
  | 'DOWNLOADS'
  | 'APPDATA_LOCAL'
  | 'APPDATA_ROAMING'
  | 'USER_TEMP'
  | 'APPLICATION_DATA'
  | 'ANDROID_SDK'
  | 'ANDROID_AVD'
  | 'WSL'
  | 'NODE_DEPENDENCY'
  | 'PACKAGE_CACHE'
  | 'DEVELOPMENT'
  | 'UNKNOWN';
export type SignatureStatus = 'VALID_SIGNED' | 'SIGNED_INVALID_OR_UNTRUSTED' | 'UNSIGNED' | 'UNKNOWN' | 'NOT_APPLICABLE';
export type KnowledgeSource = 'NCL_BUILTIN_KNOWLEDGE' | 'OFFICIAL_DOCUMENTATION' | 'WEB_RESEARCH' | 'AI_ANALYSIS';
export type OfficialKnowledgeStatus = 'VERIFIED' | 'PARTIALLY_VERIFIED' | 'STALE' | 'CONFLICTED' | 'UNAVAILABLE';
export type OfficialClaimStatus = 'SUPPORTED' | 'PARTIALLY_SUPPORTED' | 'CONFLICTED' | 'UNSUPPORTED';
export type OfficialSourceType = 'PRODUCT_DOCUMENTATION' | 'SUPPORT_ARTICLE' | 'TECHNICAL_GUIDE' | 'DOWNLOAD_CATALOG';
export type OfficialSourceStatus = 'AVAILABLE' | 'STALE' | 'UNAVAILABLE' | 'REJECTED';
export type OfficialResearchStatus = 'COMPLETE' | 'PARTIAL' | 'OFFLINE' | 'TIMEOUT' | 'CANCELLED' | 'FAILED' | 'UNAVAILABLE';
export type AdvisorProviderStatus = 'AVAILABLE' | 'OFFLINE' | 'TIMEOUT' | 'UNAUTHORIZED' | 'RATE_LIMITED' | 'FAILED';
export type AdvisorMessageRole = 'USER' | 'ADVISOR';
export type KnowledgeCategory =
  | 'SYSTEM_COMPONENT'
  | 'APPLICATION_COMPONENT'
  | 'APPLICATION_CACHE'
  | 'INSTALLER'
  | 'DEVELOPMENT_DEPENDENCY'
  | 'VIRTUAL_DISK'
  | 'EMULATOR_COMPONENT'
  | 'SNAPSHOT'
  | 'USER_DATA'
  | 'RECYCLE_BIN_ITEM'
  | 'DOWNLOAD_PACKAGE'
  | 'UNKNOWN';
export type FunctionalRole =
  | 'REQUIRED_RUNTIME'
  | 'USER_DATA'
  | 'CACHE'
  | 'INSTALLER'
  | 'DEPENDENCY'
  | 'SNAPSHOT'
  | 'SYSTEM_IMAGE'
  | 'VIRTUAL_DISK'
  | 'MODEL_DATA'
  | 'PACKAGE'
  | 'UNKNOWN';
export type RecognitionStatus = 'RECOGNIZED' | 'PROBABLE' | 'AMBIGUOUS' | 'UNKNOWN';
export type RecognitionField = 'NAME' | 'PATH' | 'EXTENSION' | 'CONTEXT' | 'APPLICATION_ID' | 'CATEGORY' | 'PRODUCT_NAME' | 'EVIDENCE_CODE';
export type RecognitionOperator = 'EQUALS' | 'MATCHES' | 'INCLUDES' | 'NOT_MATCHES';
export type EvidenceHierarchyLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type PrognosisStatus = 'KNOWN' | 'CONDITIONAL' | 'INSUFFICIENT_EVIDENCE' | 'UNKNOWN';
export type ImpactLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' | 'UNKNOWN';
export type Recoverability =
  | 'EASILY_RECREATABLE'
  | 'RECREATABLE_WITH_TOOL'
  | 'RECOVERABLE_FROM_RECYCLE_BIN'
  | 'REINSTALLABLE'
  | 'USER_DATA_LOSS_POSSIBLE'
  | 'ENVIRONMENT_LOSS_POSSIBLE'
  | 'UNKNOWN';
export type TherapyRecommendation =
  | 'KEEP'
  | 'CLEAN'
  | 'REVIEW'
  | 'REMOVE_VIA_APPLICATION'
  | 'REMOVE_VIA_SYSTEM_TOOL'
  | 'UNINSTALL'
  | 'MOVE'
  | 'ARCHIVE'
  | 'COMPACT'
  | 'EMPTY_RECYCLE_BIN'
  | 'RECREATE'
  | 'DO_NOT_DELETE_DIRECTLY'
  | 'INSUFFICIENT_EVIDENCE';
export type TherapyMethod =
  | 'DELETE_FILE'
  | 'RECYCLE_BIN'
  | 'APPLICATION_SETTINGS'
  | 'WINDOWS_SETTINGS'
  | 'PACKAGE_MANAGER'
  | 'SDK_MANAGER'
  | 'AVD_MANAGER'
  | 'WSL_MANAGEMENT'
  | 'UNINSTALLER'
  | 'MOVE_FILE'
  | 'ARCHIVE_FILE'
  | 'COMPACTION'
  | 'MANUAL_REVIEW'
  | 'NONE';
export type AutomationEligibility = 'NOT_AUTOMATABLE' | 'GUIDANCE_ONLY' | 'ELIGIBLE_FOR_FUTURE_AUTOMATION' | 'ALREADY_ALLOWLISTED';
export type DirectDeleteSafety = 'DIRECT_DELETE_ACCEPTABLE' | 'DIRECT_DELETE_NOT_RECOMMENDED' | 'DIRECT_DELETE_DANGEROUS' | 'DIRECT_DELETE_UNKNOWN';
export type TherapyReversibility = 'EASY' | 'TOOL_DEPENDENT' | 'BACKUP_DEPENDENT' | 'NOT_GUARANTEED' | 'NOT_APPLICABLE' | 'UNKNOWN';
export type RecommendationType =
  | 'REVIEW'
  | 'CLEAN_CANDIDATE'
  | 'OPTIMIZATION_CANDIDATE'
  | 'RECREATABLE_CANDIDATE'
  | 'PROTECTED'
  | 'INSUFFICIENT_EVIDENCE';
export type Reclaimability = 'ESTIMATED' | 'CONFIRMED' | 'UNKNOWN' | 'NONE';
export type FutureReversibility = 'RECREATABLE' | 'REVERSIBLE_WITH_BACKUP' | 'NOT_GUARANTEED' | 'NOT_APPLICABLE';

export const storageActionKinds = [
  'OPTIMIZE',
  'CLEAN',
  'MOVE',
  'ARCHIVE',
  'REORGANIZE',
  'IGNORE',
  'PROTECT',
] as const;

export type StorageActionKind = (typeof storageActionKinds)[number];

/** A discoverable or user-selected boundary that can be inventoried later. */
export interface StorageTarget {
  id: string;
  displayName: string;
  kind: StorageTargetKind;
  medium: StorageMedium;
  location: string | null;
  availability: 'AVAILABLE' | 'UNAVAILABLE' | 'UNKNOWN';
}

/** Capacity and analysis measurements stay distinct and may be unavailable. */
export interface StorageMetrics {
  capacityBytes: KnownOrUnknown;
  usedBytes: KnownOrUnknown;
  freeBytes: KnownOrUnknown;
  analyzedBytes: number;
  reclaimableBytes: KnownOrUnknown;
}

export interface VolumeInfo extends StorageTarget {
  kind: 'VOLUME' | 'REMOVABLE';
  mountPoint: string;
  filesystem: string | 'unknown';
  metrics: StorageMetrics;
}

export interface StorageItem {
  id: string;
  name: string;
  path: string;
  kind: StorageItemKind;
  logicalBytes: number;
  occupiedBytes: KnownOrUnknown;
  reclaimableBytes: KnownOrUnknown;
  category: StorageCategory;
}

export interface Volume extends StorageItem {
  kind: 'volume';
  label: string | null;
}

export interface Folder extends StorageItem {
  kind: 'folder';
}

export interface FileItem extends StorageItem {
  kind: 'file';
  extension: string | null;
}

export interface ScanError {
  path: string;
  code: string;
  message: string;
}

export type ScanSkipReason =
  | 'REPARSE_POINT'
  | 'SYMBOLIC_LINK'
  | 'DISAPPEARED'
  | 'UNSUPPORTED_ITEM'
  | 'DUPLICATE_PATH';

export interface ScanSkip {
  path: string;
  reason: ScanSkipReason;
}

export interface ScanMetrics {
  files: number;
  folders: number;
  logicalBytes: number;
  durationMs: number;
  errors: number;
  skipped: number;
  cloudOnlyFiles: number;
}

export interface ConsumptionPoint {
  name: string;
  path: string;
  kind: 'folder' | 'file';
  logicalBytes: number;
  occupiedBytes: KnownOrUnknown;
  availability: StorageAvailability;
  percentage: number | 'unknown';
  files: number;
  folders: number;
  complete: boolean;
}

export interface DirectoryAggregation {
  path: string;
  analyzedBytes: number;
  criticalPoints: ConsumptionPoint[];
  complete: boolean;
  analysis?: StorageAnalysis;
}

export interface ScanProgress extends ScanMetrics {
  rootPath: string;
  phase: 'scanning';
  progressPercent: 'unknown';
  /** A reliable, but possibly partial, snapshot of the selected target's direct children. */
  insight?: DirectoryAggregation;
  timeToFirstInsightMs?: number;
}

export interface ScanResult {
  rootPath: string;
  metrics: ScanMetrics;
  criticalPoints: ConsumptionPoint[];
  directoryAggregations: DirectoryAggregation[];
  errors: ScanError[];
  skippedItems: ScanSkip[];
  status: ScanStatus;
  complete: boolean;
  cancelled: boolean;
  analysis?: StorageAnalysis;
}

export interface FileClassification {
  category: StorageCategory;
  evidence: ClassificationEvidence;
  confidence: ClassificationConfidence;
  ruleOrigin: ClassificationRuleOrigin;
  context: string | null;
  secondaryTags: readonly string[];
}

export interface AnalyzedFile {
  name: string;
  path: string;
  logicalBytes: number;
  extension: string | null;
  category: StorageCategory;
  context: string | null;
  evidence: ClassificationEvidence;
  confidence: ClassificationConfidence;
  modifiedAt: string | null;
  createdAt: string | null;
}

export interface InspectionEvidence {
  type: InspectionEvidenceType;
  code: string;
  detail: string;
}

export interface ApplicationContext {
  id: string;
  name: string;
  publisher: string | 'unknown';
  evidence: readonly InspectionEvidence[];
  confidence: InspectionConfidence;
}

export interface RecognitionCondition {
  field: RecognitionField;
  operator: RecognitionOperator;
  value: string;
  weight: number;
  hierarchy: EvidenceHierarchyLevel;
  description: string;
  required?: boolean;
  contextual?: boolean;
}

export interface KnowledgeEntry {
  id: string;
  version: number;
  source: KnowledgeSource;
  canonicalName: string;
  category: KnowledgeCategory;
  technology: string;
  vendor: string | 'unknown';
  description: string;
  typicalPurpose: string;
  componentRole: FunctionalRole;
  recognitionRules: readonly RecognitionCondition[];
  requiredEvidence: readonly string[];
  supportingEvidence: readonly string[];
  conflictingEvidence: readonly RecognitionCondition[];
  confidencePolicy: {
    highMinimumScore: number;
    mediumMinimumScore: number;
    requireContextForHigh: boolean;
  };
  unknowns: readonly string[];
}

export interface OfficialClaim {
  id: string;
  statement: string;
  sourceIds: readonly string[];
  status: OfficialClaimStatus;
}

export interface OfficialSourceProvenance {
  id: string;
  url: string;
  domain: string;
  vendor: string;
  title: string;
  type: OfficialSourceType;
  consultedAt: string;
  documentDate: string | 'unknown';
  evidence: string;
  supportedClaimIds: readonly string[];
  status: OfficialSourceStatus;
}

export interface OfficialKnowledgeEntry {
  id: string;
  knowledgeId: string;
  version: number;
  vendor: string;
  product: string;
  topic: string;
  claims: readonly OfficialClaim[];
  sources: readonly OfficialSourceProvenance[];
  verifiedAt: string;
  reviewAfter: string;
  status: OfficialKnowledgeStatus;
  gaps: readonly string[];
}

export interface OfficialResearchRequest {
  knowledgeId: string;
  technicalTerms: readonly string[];
}

export interface OfficialResearchObservation {
  sourceId: string;
  url: string;
  status: 'CONFIRMED' | 'NOT_CONFIRMED' | 'UNAVAILABLE';
  matchedClaimIds: readonly string[];
  detail: string;
}

export interface OfficialResearchResult {
  researchId: string;
  knowledgeId: string;
  status: OfficialResearchStatus;
  queryTerms: readonly string[];
  startedAt: string;
  completedAt: string;
  observations: readonly OfficialResearchObservation[];
  errors: readonly string[];
  libraryUpdated: false;
}

export interface AdvisorContext {
  schemaVersion: 1;
  fileDisplayName: string;
  generalizedLocation: string;
  logicalSize: KnownOrUnknown;
  category: KnowledgeCategory;
  recognition: {
    knowledgeId: string | 'unknown';
    canonicalName: string;
    confidence: InspectionConfidence;
    status: RecognitionStatus;
    technology: string | 'unknown';
  };
  application: { name: string; vendor: string } | 'unknown';
  knowledgeClaims: readonly { id: string; statement: string; status: OfficialClaimStatus }[];
  officialKnowledge: {
    id: string;
    version: number;
    status: OfficialKnowledgeStatus;
    allowedSourceIds: readonly string[];
  } | 'unavailable';
  prognosis: {
    status: PrognosisStatus;
    impactLevel: ImpactLevel;
    consequences: readonly string[];
    recoverability: readonly Recoverability[];
    warnings: readonly string[];
  };
  therapy: {
    recommendation: TherapyRecommendation;
    preferredMethod: TherapyMethod;
    directDeleteSafety: DirectDeleteSafety;
    prerequisites: readonly string[];
    warnings: readonly string[];
    ruleId: string | 'none';
    ruleVersion: number | 'unknown';
  };
  protection: FileInspection['protection']['state'];
  unknowns: readonly string[];
}

export interface AdvisorConversationMessage {
  role: AdvisorMessageRole;
  text: string;
}

export interface AdvisorAskRequest {
  inspection: FileInspection;
  userQuestion: string;
  userIntent?: string;
  history?: readonly AdvisorConversationMessage[];
}

export interface AdvisorProviderDescriptor {
  id: string;
  model: string;
  version: string;
  mode: 'LOCAL_REFERENCE' | 'REMOTE_GATEWAY';
  capabilities: readonly ('STRUCTURED_RESPONSE' | 'MULTI_TURN' | 'USAGE_REPORTING')[];
  privacyNotice: string;
}

export interface AdvisorProviderUsage {
  inputUnits: number;
  outputUnits: number;
  metric: 'CHARACTERS' | 'TOKENS';
}

export interface AdvisorStructuredResponse {
  summary: string;
  whatItIs: string;
  consequence: string;
  recommendationExplanation: string;
  alternatives: readonly string[];
  questionsForUser: readonly string[];
  uncertainty: string;
  sourceReferences: readonly string[];
}

export interface AdvisorAnswer {
  answerId: string;
  status: AdvisorProviderStatus;
  provider: AdvisorProviderDescriptor;
  response: AdvisorStructuredResponse;
  validation: {
    safe: boolean;
    fallbackUsed: boolean;
    codes: readonly string[];
  };
  usage: AdvisorProviderUsage;
  cacheHit: boolean;
  contextFingerprint: string;
  performance: { totalMs: number; providerMs: number; validationMs: number };
  execution: 'NOT_EXECUTED';
}

export interface WeightedRecognitionEvidence {
  field: RecognitionField;
  hierarchy: EvidenceHierarchyLevel;
  weight: number;
  description: string;
  value: string;
}

export interface RecognitionResult {
  knowledgeId: string | 'unknown';
  knowledgeVersion: number | 'unknown';
  candidateKnowledgeIds: readonly string[];
  canonicalName: string;
  description: string;
  technology: string | 'unknown';
  vendor: string | 'unknown';
  category: KnowledgeCategory;
  componentRole: FunctionalRole;
  typicalPurpose: string | 'unknown';
  evidence: readonly WeightedRecognitionEvidence[];
  conflictingEvidence: readonly WeightedRecognitionEvidence[];
  confidence: InspectionConfidence;
  status: RecognitionStatus;
  contexts: {
    application: ApplicationContext | 'unknown';
    location: { id: FileContextId; label: string };
    state: StorageAvailability;
  };
  unknowns: readonly string[];
  performance: {
    registryMatchingMs: number;
    evidenceEvaluationMs: number;
    totalMs: number;
  };
  recommendation: 'NOT_PROVIDED';
}

export interface TherapyAuditEvidence {
  type: 'RECOGNITION_EVIDENCE' | 'THERAPY_RULE' | 'RULE_VERSION' | 'CONTEXT' | 'CONFIDENCE' | 'SAFETY_GUARD' | 'OFFICIAL_CLAIM' | 'OFFICIAL_SOURCE';
  code: string;
  detail: string;
}

export interface Prognosis {
  status: PrognosisStatus;
  impactLevel: ImpactLevel;
  confidence: InspectionConfidence;
  consequences: readonly string[];
  recoverability: readonly Recoverability[];
  dependencies: readonly string[];
  warnings: readonly string[];
  evidence: readonly TherapyAuditEvidence[];
  unknowns: readonly string[];
}

export interface Therapy {
  recommendation: TherapyRecommendation;
  preferredMethod: TherapyMethod;
  alternatives: readonly TherapyRecommendation[];
  prerequisites: readonly string[];
  warnings: readonly string[];
  expectedBenefit: {
    kind: 'SPACE_INVOLVED' | 'POTENTIAL_SPACE_RECOVERY' | 'UNKNOWN';
    bytes: KnownOrUnknown;
    description: string;
  };
  reversibility: TherapyReversibility;
  confidence: InspectionConfidence;
  automationEligibility: AutomationEligibility;
  directDeleteSafety: DirectDeleteSafety;
  requiresUserIntent: boolean;
  evidence: readonly TherapyAuditEvidence[];
  ruleId: string | 'none';
  ruleVersion: number | 'unknown';
  provenance: {
    builtInKnowledge: true;
    officialKnowledgeId: string | 'none';
    officialKnowledgeVersion: number | 'unknown';
    officialStatus: OfficialKnowledgeStatus | 'UNMAPPED';
    claimIds: readonly string[];
    sourceIds: readonly string[];
  };
}

export interface PrognosisTherapyResult {
  prognosis: Prognosis;
  therapy: Therapy;
  performance: {
    registryMatchingMs: number;
    contextOverrideMs: number;
    totalMs: number;
  };
  execution: 'NOT_EXECUTED';
}

export interface TherapyContextConstraint {
  locationAny?: readonly FileContextId[];
  locationNone?: readonly FileContextId[];
  applicationAny?: readonly string[];
  protectionAny?: readonly FileInspection['protection']['state'][];
}

export interface TherapyRule {
  id: string;
  version: number;
  knowledgeId: string;
  requiredRecognitionConfidence: Exclude<InspectionConfidence, 'UNKNOWN'>;
  contextConstraints: TherapyContextConstraint;
  minimumRecognitionEvidence: number;
  prognosis: Omit<Prognosis, 'confidence' | 'evidence'>;
  therapy: Omit<Therapy, 'confidence' | 'evidence' | 'ruleId' | 'ruleVersion' | 'expectedBenefit' | 'provenance'>;
  overrides: readonly {
    id: string;
    constraints: TherapyContextConstraint;
    prognosis?: Partial<Omit<Prognosis, 'confidence' | 'evidence'>>;
    therapy?: Partial<Omit<Therapy, 'confidence' | 'evidence' | 'ruleId' | 'ruleVersion' | 'expectedBenefit' | 'provenance'>>;
  }[];
}

export interface FileInspectionRequest {
  path: string;
  known?: {
    name?: string;
    logicalBytes?: number;
    occupiedBytes?: KnownOrUnknown;
    category?: StorageCategory;
    classificationEvidence?: ClassificationEvidence | 'DIRECTORY_AGGREGATION';
    classificationConfidence?: ClassificationConfidence;
    createdAt?: string | null;
    modifiedAt?: string | null;
    availability?: StorageAvailability;
    storageTarget?: string;
  };
}

export interface FileInspection {
  identity: {
    name: string;
    fullPath: string;
    extension: string | 'unknown';
  };
  context: {
    primary: FileContextId;
    label: string;
    knownLocations: readonly FileContextId[];
    parentDirectories: readonly string[];
    knownContext: string | 'unknown';
  };
  application: ApplicationContext | 'unknown';
  metadata: {
    logicalSize: KnownOrUnknown;
    occupiedSize: KnownOrUnknown;
    createdAt: string | 'unknown';
    modifiedAt: string | 'unknown';
    fileAttributes: readonly string[] | 'unknown';
    storageCategory: StorageCategory | 'unknown';
    classificationEvidence: string | 'unknown';
    classificationConfidence: InspectionConfidence;
    storageTarget: string | 'unknown';
    cloudLocalState: StorageAvailability;
    executableMetadata: 'available' | 'unavailable' | 'not_applicable' | 'unknown';
    digitalSignature: SignatureStatus;
    publisher: string | 'unknown';
    productName: string | 'unknown';
    fileVersion: string | 'unknown';
    productVersion: string | 'unknown';
    description: string | 'unknown';
    copyright: string | 'unknown';
    associatedApplication: string | 'unknown';
  };
  evidence: readonly InspectionEvidence[];
  confidence: InspectionConfidence;
  protection: {
    state: 'PROTECTED' | 'READ_ONLY_INSPECTION' | 'UNKNOWN';
    reasons: readonly string[];
  };
  unknowns: readonly string[];
  performance: {
    totalMs: number;
    metadataRetrievalMs: number;
    signatureVerificationMs: number;
    contextResolutionMs: number;
  };
  recommendation: 'NOT_PROVIDED';
  recognition?: RecognitionResult;
  guidance?: PrognosisTherapyResult;
  officialKnowledge?: OfficialKnowledgeEntry;
}

export interface CategoryAnalysis {
  category: StorageCategory;
  logicalBytes: number;
  files: number;
  percentage: number | 'unknown';
  largestFiles: readonly AnalyzedFile[];
}

export interface ExtensionAnalysis {
  extension: string | null;
  logicalBytes: number;
  files: number;
}

export interface DevelopmentContextAnalysis {
  context: string;
  logicalBytes: number;
  files: number;
}

export interface StorageAnalysis {
  targetPath: string;
  logicalBytes: number;
  files: number;
  completeness: AnalysisCompleteness;
  categories: readonly CategoryAnalysis[];
  extensionsByBytes: readonly ExtensionAnalysis[];
  extensionsByCount: readonly ExtensionAnalysis[];
  extensionCount: number;
  largeFiles: readonly AnalyzedFile[];
  developmentContexts: readonly DevelopmentContextAnalysis[];
  timeToFirstAnalysisMs: number | null;
}

export interface OptimizationFinding {
  id: string;
  path: string;
  name: string;
  kind: 'folder' | 'file';
  logicalBytes: number;
  category: StorageCategory;
  context: string | null;
  modifiedAt: string | null;
  classificationEvidence: ClassificationEvidence | 'DIRECTORY_AGGREGATION';
  confidence: ClassificationConfidence;
  complete: boolean;
  itemCount: number;
}

export interface OptimizationRecommendation {
  id: string;
  findingId: string;
  type: RecommendationType;
  ruleId: string;
  ruleVersion: number;
  reason: string;
  evidence: readonly string[];
  confidence: ClassificationConfidence;
  risk: RiskLevel;
  affectedBytes: number;
  reclaimableBytes: KnownOrUnknown;
  reclaimability: Reclaimability;
  consequence: string;
  suggestedAction: StorageActionKind;
  futureReversibility: FutureReversibility;
}

export interface OptimizationSummary {
  lowRiskBytes: KnownOrUnknown;
  reviewBytes: number;
  recreatableBytes: KnownOrUnknown;
  organizationBytes: number;
  protectedBytes: number;
  recommendations: number;
  reclaimableTotalKnown: boolean;
}

export interface SimulationPlanItem {
  recommendationId: string;
  findingId: string;
  path: string;
  expectedLogicalBytes: number;
  expectedModifiedAt: string | null;
  identityEvidence: string;
  ruleId: string;
  ruleVersion: number;
  risk: RiskLevel;
  intendedAction: StorageActionKind;
  reclaimableBytes: KnownOrUnknown;
  findingKind: 'folder' | 'file';
  category: StorageCategory;
  context: string | null;
  classificationEvidence: ClassificationEvidence | 'DIRECTORY_AGGREGATION';
  confidence: ClassificationConfidence;
  complete: boolean;
}

export interface SimulationPlan {
  id: string;
  mode: 'PREVIEW_ONLY';
  targetPath: string;
  items: readonly SimulationPlanItem[];
  affectedBytes: number;
  potentialReclaimableBytes: KnownOrUnknown;
  warnings: readonly string[];
  protectedItems: readonly string[];
  skippedItems: readonly string[];
  requiresRevalidation: true;
}

export type CleanupRemovalMethod = 'DELETE' | 'TRASH' | 'SKIP';
export type CleanupItemState =
  | 'PENDING'
  | 'REVALIDATING'
  | 'READY'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'SKIPPED'
  | 'STALE'
  | 'FAILED'
  | 'CANCELLED';
export type CleanupOperationStatus = 'COMPLETED' | 'PARTIAL' | 'CANCELLED' | 'NOT_EXECUTED';

export interface CleanupConfirmationItem {
  simulationItem: SimulationPlanItem;
  state: 'READY';
  removalMethod: CleanupRemovalMethod;
  currentIdentity: string;
}

export interface CleanupConfirmationSummary {
  confirmationId: string;
  simulationId: string;
  targetPath: string;
  createdAt: string;
  expiresAt: string;
  executionEnabled: boolean;
  readyItems: readonly CleanupConfirmationItem[];
  skippedItems: readonly CleanupItemReport[];
  estimatedReclaimableBytes: number;
  consequence: string;
}

export interface CleanupExecutionPlan {
  operationId: string;
  simulationId: string;
  targetPath: string;
  createdAt: string;
  confirmedAt: string;
  confirmationId: string;
  confirmationState: 'EXPLICITLY_CONFIRMED';
  items: readonly CleanupConfirmationItem[];
  estimatedReclaimableBytes: number;
}

export interface CleanupItemReport {
  path: string;
  ruleId: string;
  ruleVersion: number;
  state: CleanupItemState;
  removalMethod: CleanupRemovalMethod;
  estimatedBytes: number;
  actualLogicalBytesRemoved: number;
  reason: string;
  errorCode: string | null;
}

export interface CleanupProgress {
  operationId: string;
  currentPath: string | null;
  completed: number;
  skipped: number;
  failed: number;
  total: number;
  cancelled: boolean;
}

export interface CleanupReport {
  operationId: string;
  simulationId: string;
  targetPath: string;
  status: CleanupOperationStatus;
  startedAt: string;
  completedAt: string;
  estimatedReclaimableBytes: number;
  actualLogicalBytesRemoved: number;
  freeBytesBefore: KnownOrUnknown;
  freeBytesAfter: KnownOrUnknown;
  observedFreeBytesDelta: KnownOrUnknown;
  completedItems: number;
  skippedItems: number;
  failedItems: number;
  cancelledItems: number;
  items: readonly CleanupItemReport[];
  auditLogPath: string;
}

export interface StorageHotspot {
  targetPath: string;
  name: string;
  path: string;
  kind: 'folder' | 'file';
  logicalBytes: number;
  occupiedBytes: KnownOrUnknown;
  availability: StorageAvailability;
  percentage: number | 'unknown';
  files: number;
  folders: number;
  depth: number;
  evidence: readonly string[];
  completeness: AnalysisCompleteness;
  scanState: ScanStatus;
  criticality: HotspotCriticality;
  systemContext: SystemContext;
  childrenSummary: { files: number; folders: number };
}

export interface StorageDiagnosis {
  targetPath: string;
  breadcrumbs: readonly { name: string; path: string }[];
  hotspots: readonly StorageHotspot[];
  completeness: AnalysisCompleteness;
  scanState: ScanStatus;
  principal: StorageHotspot | null;
  requiresScan: boolean;
}

export interface Finding {
  id: string;
  item: StorageItem;
  evidence: readonly string[];
  createdAt: string;
}

export interface OptimizationCandidate {
  findingId: string;
  potentialBenefitBytes: KnownOrUnknown;
  reclaimableBytes: KnownOrUnknown;
  risk: RiskLevel;
}

export interface Recommendation {
  id: string;
  findingId: string;
  candidate: OptimizationCandidate;
  supportedActions: readonly StorageActionKind[];
  rationale: string;
  requiresReview: true;
}

export interface ActionOperation {
  id: string;
  recommendationId: string;
  kind: StorageActionKind;
  mode: 'PREVIEW_ONLY';
}

export interface ActionResult {
  operationId: string;
  status: 'NOT_EXECUTED';
  affectedItems: 0;
  reclaimedBytes: 0;
  movedBytes: 0;
  reason: string;
}

export interface NclApi {
  listVolumes(): Promise<VolumeInfo[]>;
  selectFolder(): Promise<string | null>;
  startScan(rootPath: string): Promise<ScanResult>;
  cancelScan(): Promise<boolean>;
  onScanProgress(listener: (progress: ScanProgress) => void): () => void;
  prepareCleanup(plan: SimulationPlan): Promise<CleanupConfirmationSummary>;
  executeCleanup(confirmationId: string): Promise<CleanupReport>;
  cancelCleanup(): Promise<boolean>;
  onCleanupProgress(listener: (progress: CleanupProgress) => void): () => void;
  inspectFile(request: FileInspectionRequest): Promise<FileInspection>;
  researchOfficialKnowledge(request: OfficialResearchRequest): Promise<OfficialResearchResult>;
  cancelOfficialResearch(): Promise<boolean>;
  openOfficialSource(url: string): Promise<boolean>;
  askAdvisor(request: AdvisorAskRequest): Promise<AdvisorAnswer>;
}
