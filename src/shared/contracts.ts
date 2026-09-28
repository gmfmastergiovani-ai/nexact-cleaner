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
}

export interface StorageHotspot {
  targetPath: string;
  name: string;
  path: string;
  kind: 'folder' | 'file';
  logicalBytes: number;
  occupiedBytes: KnownOrUnknown;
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
}
