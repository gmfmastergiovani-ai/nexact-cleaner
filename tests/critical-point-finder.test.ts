import { describe, expect, it } from 'vitest';
import {
  buildBreadcrumbs,
  classifyCriticality,
  createDiagnosis,
  DiagnosticSession,
  identifySystemContext,
} from '../src/disk/critical-point-finder';
import type { ConsumptionPoint, DirectoryAggregation, ScanResult } from '../src/shared/contracts';

const point = (name: string, bytes: number, percentage: number, kind: 'folder' | 'file' = 'folder'): ConsumptionPoint => ({
  name,
  path: `C:\\Demo\\${name}`,
  kind,
  logicalBytes: bytes,
  occupiedBytes: 'unknown',
  availability: 'LOCAL',
  percentage,
  files: kind === 'file' ? 1 : 3,
  folders: kind === 'file' ? 0 : 2,
  complete: true,
});

const aggregation = (points: ConsumptionPoint[], complete = true, itemPath = 'C:\\Demo'): DirectoryAggregation => ({
  path: itemPath,
  analyzedBytes: points.reduce((total, item) => total + item.logicalBytes, 0),
  criticalPoints: points,
  complete,
});

describe('Critical Point Finder', () => {
  it('classifies a dominant hotspot by its relative share', () => {
    expect(classifyCriticality(60, 60, true)).toBe('DOMINANT');
  });

  it('keeps a balanced distribution below dominant', () => {
    expect([25, 25, 25, 25].map((share) => classifyCriticality(25, share, true)))
      .toEqual(['HIGH_CONSUMPTION', 'HIGH_CONSUMPTION', 'HIGH_CONSUMPTION', 'HIGH_CONSUMPTION']);
  });

  it('uses relative thresholds for small and large targets', () => {
    expect(classifyCriticality(60 * 1024 ** 2, 60, true)).toBe('DOMINANT');
    expect(classifyCriticality(40 * 1024 ** 3, 4, true)).toBe('NORMAL');
    expect(classifyCriticality(40 * 1024 ** 3, 8, true)).toBe('RELEVANT');
  });

  it('includes an individual large file in the diagnosis', () => {
    const diagnosis = createDiagnosis('C:\\Demo', aggregation([point('disk.vhdx', 38, 76, 'file'), point('Data', 12, 24)]));
    expect(diagnosis.principal).toMatchObject({ name: 'disk.vhdx', kind: 'file', criticality: 'DOMINANT' });
    expect(diagnosis.principal?.evidence[0]).toContain('maior consumidor');
  });

  it('builds a navigable breadcrumb from the initial target', () => {
    expect(buildBreadcrumbs('C:\\', 'C:\\Users\\Giovani')).toEqual([
      { name: 'C:\\', path: 'C:\\' },
      { name: 'Users', path: 'C:\\Users' },
      { name: 'Giovani', path: 'C:\\Users\\Giovani' },
    ]);
  });

  it('marks partial results and suppresses percentages and classification', () => {
    const diagnosis = createDiagnosis('C:\\Demo', aggregation([point('Blocked', 10, 100)], false), 'COMPLETED');
    expect(diagnosis).toMatchObject({ completeness: 'PARTIAL' });
    expect(diagnosis.hotspots[0]).toMatchObject({ percentage: 'unknown', criticality: 'UNDETERMINED' });
    expect(diagnosis.hotspots[0].evidence[0]).toContain('percentual não foi calculado');
  });

  it('identifies system and protected folders only as context', () => {
    expect(identifySystemContext('C:\\Windows\\System32')).toBe('SYSTEM_FOLDER');
    expect(identifySystemContext('C:\\System Volume Information')).toBe('PROTECTED_FOLDER');
    expect(identifySystemContext('C:\\Users')).toBe('NONE');
  });

  it('does not associate large size with waste or deletion', () => {
    const source = JSON.stringify(createDiagnosis('C:\\Demo', aggregation([point('Archive', 90, 90)])));
    expect(source).not.toMatch(/waste|lixo|delete|exclusão|reclaimable/i);
  });

  it('requests a scan only when the target has no cached aggregation', () => {
    const session = new DiagnosticSession();
    expect(session.diagnosis('C:\\Demo', 'C:\\Demo\\Missing').requiresScan).toBe(true);
  });

  it('reuses an aggregation and records the avoided rescan', () => {
    const session = new DiagnosticSession();
    const rootAggregation = aggregation([point('Data', 42, 100)]);
    const result: ScanResult = {
      rootPath: 'C:\\Demo',
      metrics: { files: 3, folders: 2, logicalBytes: 42, durationMs: 5, errors: 0, skipped: 0, cloudOnlyFiles: 0 },
      criticalPoints: rootAggregation.criticalPoints,
      directoryAggregations: [rootAggregation],
      errors: [], skippedItems: [], status: 'COMPLETED', complete: true, cancelled: false,
    };
    session.ingest(result);
    expect(session.has('c:\\demo')).toBe(true);
    expect(session.diagnosis('C:\\Demo', 'C:\\Demo').requiresScan).toBe(false);
    expect(session.rescansAvoided).toBe(1);
  });

  it('keeps file and folder counts in the children summary', () => {
    const hotspot = createDiagnosis('C:\\Demo', aggregation([point('Data', 42, 100)])).hotspots[0];
    expect(hotspot.childrenSummary).toEqual({ files: 3, folders: 2 });
  });

  it('uses exact percentages supplied by a complete aggregation', () => {
    const hotspot = createDiagnosis('C:\\Demo', aggregation([point('Data', 1, 33.33)])).hotspots[0];
    expect(hotspot.percentage).toBe(33.33);
  });
});
