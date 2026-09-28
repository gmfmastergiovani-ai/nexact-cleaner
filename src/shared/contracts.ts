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

export interface ScanMetrics {
  files: number;
  folders: number;
  logicalBytes: number;
  durationMs: number;
  errors: number;
}

export interface ConsumptionPoint {
  name: string;
  path: string;
  kind: 'folder' | 'file';
  logicalBytes: number;
  occupiedBytes: KnownOrUnknown;
}

export interface ScanProgress extends ScanMetrics {
  rootPath: string;
  phase: 'scanning';
}

export interface ScanResult {
  rootPath: string;
  metrics: ScanMetrics;
  criticalPoints: ConsumptionPoint[];
  errors: ScanError[];
  cancelled: boolean;
}

export interface Finding {
  id: string;
  item: StorageItem;
  evidence: readonly string[];
  createdAt: string;
}

export interface CleanupCandidate {
  findingId: string;
  reclaimableBytes: KnownOrUnknown;
  risk: RiskLevel;
}

export interface Recommendation {
  id: string;
  findingId: string;
  candidate: CleanupCandidate;
  rationale: string;
  requiresReview: true;
}

export interface CleanupOperation {
  id: string;
  recommendationId: string;
  mode: 'PREVIEW_ONLY';
}

export interface CleanupResult {
  operationId: string;
  status: 'NOT_EXECUTED';
  deletedItems: 0;
  reclaimedBytes: 0;
  reason: string;
}

export interface NclApi {
  selectFolder(): Promise<string | null>;
  startScan(rootPath: string): Promise<ScanResult>;
  cancelScan(): Promise<boolean>;
  onScanProgress(listener: (progress: ScanProgress) => void): () => void;
}
