import type {
  ConsumptionPoint,
  DirectoryAggregation,
  HotspotCriticality,
  ScanResult,
  ScanStatus,
  StorageDiagnosis,
  StorageHotspot,
  SystemContext,
} from '../shared/contracts.js';

const TEN_GIB = 10 * 1024 ** 3;
const systemFolders = new Set(['windows', 'program files', 'program files (x86)', 'programdata']);
const protectedFolders = new Set(['system volume information', '$recycle.bin', 'recovery']);

export function findCriticalPoints(
  points: readonly ConsumptionPoint[],
  limit = 10,
): ConsumptionPoint[] {
  return [...points]
    .sort((left, right) => right.logicalBytes - left.logicalBytes || left.name.localeCompare(right.name))
    .slice(0, Math.max(0, limit));
}

export function classifyCriticality(
  logicalBytes: number,
  percentage: number | 'unknown',
  complete: boolean,
): HotspotCriticality {
  if (!complete || percentage === 'unknown') return 'UNDETERMINED';
  if (percentage >= 50) return 'DOMINANT';
  if (percentage >= 25) return 'HIGH_CONSUMPTION';
  if (percentage >= 10 || (percentage >= 5 && logicalBytes >= TEN_GIB)) return 'RELEVANT';
  return 'NORMAL';
}

export function identifySystemContext(itemPath: string): SystemContext {
  const segments = itemPath.replaceAll('/', '\\').split('\\').filter(Boolean).map((part) => part.toLocaleLowerCase());
  if (segments.some((part) => protectedFolders.has(part))) return 'PROTECTED_FOLDER';
  if (segments.some((part) => systemFolders.has(part))) return 'SYSTEM_FOLDER';
  return 'NONE';
}

function separator(value: string) {
  return value.includes('\\') || /^[a-z]:/i.test(value) ? '\\' : '/';
}

function normalizePath(value: string) {
  const sep = separator(value);
  const other = sep === '\\' ? '/' : '\\';
  const normalized = value.replaceAll(other, sep);
  return normalized.length > 3 && normalized.endsWith(sep) ? normalized.slice(0, -1) : normalized;
}

export function buildBreadcrumbs(rootPath: string, targetPath: string) {
  const root = normalizePath(rootPath);
  const target = normalizePath(targetPath);
  const sep = separator(root);
  const rootName = /^[a-z]:\\$/i.test(root) ? root : (root.split(sep).filter(Boolean).at(-1) ?? root);
  const crumbs = [{ name: rootName, path: root }];
  if (target.toLocaleLowerCase() === root.toLocaleLowerCase()) return crumbs;
  const prefix = `${root}${root.endsWith(sep) ? '' : sep}`;
  if (!target.toLocaleLowerCase().startsWith(prefix.toLocaleLowerCase())) return crumbs;
  const relative = target.slice(prefix.length);
  let current = root;
  for (const segment of relative.split(sep).filter(Boolean)) {
    current = `${current}${current.endsWith(sep) ? '' : sep}${segment}`;
    crumbs.push({ name: segment, path: current });
  }
  return crumbs;
}

function evidenceFor(point: ConsumptionPoint, complete: boolean, index: number): string[] {
  if (!complete || point.percentage === 'unknown') {
    return ['A análise deste nível é parcial; o percentual não foi calculado sobre um universo desconhecido.'];
  }
  const share = `${point.percentage.toLocaleString('pt-BR')}%`;
  if (point.kind === 'file' && index === 0) {
    return [`É o maior consumidor encontrado neste nível e representa ${share} do conteúdo analisado.`];
  }
  return [`Representa ${share} do espaço lógico analisado neste nível.`];
}

export function createDiagnosis(
  rootPath: string,
  aggregation: DirectoryAggregation | undefined,
  scanState: ScanStatus = 'COMPLETED',
): StorageDiagnosis {
  if (!aggregation) {
    return {
      targetPath: rootPath,
      breadcrumbs: buildBreadcrumbs(rootPath, rootPath),
      hotspots: [],
      completeness: 'PARTIAL',
      scanState,
      principal: null,
      requiresScan: true,
    };
  }

  const breadcrumbs = buildBreadcrumbs(rootPath, aggregation.path);
  const hotspots = aggregation.criticalPoints.map<StorageHotspot>((point, index) => ({
    targetPath: aggregation.path,
    name: point.name,
    path: point.path,
    kind: point.kind,
    logicalBytes: point.logicalBytes,
    occupiedBytes: point.occupiedBytes,
    availability: point.availability,
    percentage: aggregation.complete ? point.percentage : 'unknown',
    files: point.files,
    folders: point.folders,
    depth: breadcrumbs.length,
    evidence: evidenceFor(point, aggregation.complete, index),
    completeness: aggregation.complete ? 'COMPLETE' : 'PARTIAL',
    scanState,
    criticality: classifyCriticality(point.logicalBytes, point.percentage, aggregation.complete),
    systemContext: identifySystemContext(point.path),
    childrenSummary: { files: point.files, folders: point.folders },
  }));

  return {
    targetPath: aggregation.path,
    breadcrumbs,
    hotspots,
    completeness: aggregation.complete ? 'COMPLETE' : 'PARTIAL',
    scanState,
    principal: hotspots[0] ?? null,
    requiresScan: false,
  };
}

/** In-memory session cache. Persistence remains deferred until history/resume is required. */
export class DiagnosticSession {
  private readonly aggregations = new Map<string, { rootPath: string; aggregation: DirectoryAggregation; status: ScanStatus }>();
  private avoidedScans = 0;

  ingest(result: ScanResult) {
    for (const aggregation of result.directoryAggregations) {
      this.aggregations.set(this.key(aggregation.path), { rootPath: result.rootPath, aggregation, status: result.status });
    }
    if (!result.directoryAggregations.some((item) => this.key(item.path) === this.key(result.rootPath))) {
      this.aggregations.set(this.key(result.rootPath), {
        rootPath: result.rootPath,
        aggregation: {
          path: result.rootPath,
          analyzedBytes: result.metrics.logicalBytes,
          criticalPoints: result.criticalPoints,
          complete: result.complete,
        },
        status: result.status,
      });
    }
  }

  diagnosis(initialRoot: string, targetPath: string): StorageDiagnosis {
    const cached = this.aggregations.get(this.key(targetPath));
    if (!cached) return createDiagnosis(initialRoot, undefined);
    this.avoidedScans += 1;
    return createDiagnosis(initialRoot, cached.aggregation, cached.status);
  }

  has(targetPath: string) {
    return this.aggregations.has(this.key(targetPath));
  }

  get rescansAvoided() {
    return this.avoidedScans;
  }

  private key(value: string) {
    return normalizePath(value).toLocaleLowerCase();
  }
}
