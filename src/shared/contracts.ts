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
}
