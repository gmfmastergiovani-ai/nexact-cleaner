import { access, mkdir, readFile, stat, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import { DiskScanner } from '../dist-electron/disk/scanner/disk-scanner.js';
import { buildOptimizationRecommendations, createSimulationPlan, extractOptimizationFindings } from '../dist-electron/storage/optimization/recommendation-engine.js';
import { SafeCleanupExecutor } from '../dist-electron/storage/cleanup/safe-cleanup-executor.js';

const localAppData = process.env.LOCALAPPDATA;
if (!localAppData) throw new Error('LOCALAPPDATA is required');
const controlledRoot = path.join(localAppData, 'NCL-04B-Controlled', randomUUID());
const targetPath = path.join(controlledRoot, '.npm-cache');
const auditDirectory = path.join(controlledRoot, 'audit');
await mkdir(path.join(targetPath, 'nested'), { recursive: true });

const selectedPaths = [];
for (let index = 0; index < 4; index += 1) {
  const filePath = path.join(targetPath, `selected-${index}.cache`);
  await writeFile(filePath, Buffer.alloc(4096 + index, index + 1));
  selectedPaths.push(filePath);
}
const stalePath = selectedPaths.at(-1);
const unselectedPath = path.join(targetPath, 'not-selected.cache');
const nestedPath = path.join(targetPath, 'nested', 'preserved.cache');
await writeFile(unselectedPath, 'must survive the first confirmed plan');
await writeFile(nestedPath, 'nested fixture');

async function analyze(target) {
  const scan = await new DiskScanner().scan(target, { maxDiagnostics: 25, maxNavigationDepth: 3 });
  const rootAggregation = { path: scan.rootPath, analyzedBytes: scan.metrics.logicalBytes, criticalPoints: scan.criticalPoints, complete: scan.complete, analysis: scan.analysis };
  const findings = extractOptimizationFindings(scan.analysis, [rootAggregation]);
  const recommendations = buildOptimizationRecommendations(findings);
  return { scan, findings, recommendations };
}

const temporaryTarget = path.join(process.env.TEMP ?? localAppData, `ncl-04b-controlled-temp-${randomUUID()}`);
await mkdir(temporaryTarget, { recursive: true });
const temporaryFile = path.join(temporaryTarget, 'controlled.tmp');
await writeFile(temporaryFile, Buffer.alloc(3072, 4));
const temporaryInput = await analyze(temporaryTarget);
const temporaryRecommendations = temporaryInput.recommendations.filter((item) => temporaryInput.findings.find((finding) => finding.id === item.findingId)?.path === temporaryFile);
if (temporaryRecommendations.length !== 1) throw new Error('Known temporary fixture did not produce exactly one recommendation');
const temporaryPlan = createSimulationPlan(temporaryInput.findings, temporaryInput.recommendations, temporaryRecommendations.map((item) => item.id), temporaryTarget);
const temporaryExecutor = new SafeCleanupExecutor({ auditDirectory, destructiveActionsEnabled: true });
const temporaryConfirmation = await temporaryExecutor.prepare(temporaryPlan);
if (temporaryConfirmation.readyItems.length !== 1) throw new Error('Known temporary fixture did not pass revalidation');
const temporaryReport = await temporaryExecutor.execute(temporaryConfirmation.confirmationId);
try { await access(temporaryFile); throw new Error('Known temporary fixture still exists'); } catch (error) { if (error?.code !== 'ENOENT') throw error; }

const first = await analyze(targetPath);
const selected = first.recommendations.filter((recommendation) => selectedPaths.includes(first.findings.find((finding) => finding.id === recommendation.findingId)?.path));
if (selected.length !== selectedPaths.length) throw new Error(`Expected ${selectedPaths.length} selected files; found ${selected.length}`);
const simulation = createSimulationPlan(first.findings, first.recommendations, selected.map((item) => item.id), targetPath);
const executor = new SafeCleanupExecutor({ auditDirectory, destructiveActionsEnabled: true });
const prepareStarted = performance.now();
const confirmation = await executor.prepare(simulation);
const revalidationMs = performance.now() - prepareStarted;
if (confirmation.readyItems.length !== selectedPaths.length) throw new Error('Controlled files did not pass initial revalidation');

await writeFile(stalePath, Buffer.alloc(8192, 9));
const future = new Date(Date.now() + 5_000);
await utimes(stalePath, future, future);
const createdAfterConfirmationPath = path.join(targetPath, 'created-after-confirmation.cache');
await writeFile(createdAfterConfirmationPath, 'must not be auto-added');

const executeStarted = performance.now();
const report = await executor.execute(confirmation.confirmationId);
const executionMs = performance.now() - executeStarted;
const selectedRemoved = await Promise.all(selectedPaths.slice(0, -1).map(async (filePath) => {
  try { await access(filePath); return false; } catch { return true; }
}));
await access(stalePath);
await access(unselectedPath);
await access(nestedPath);
await access(createdAfterConfirmationPath);
if (!selectedRemoved.every(Boolean) || report.completedItems !== selectedPaths.length - 1 || !report.items.some((item) => item.path === stalePath && item.state === 'STALE')) {
  throw new Error('Primary controlled cleanup safety assertions failed');
}

const cancelTarget = path.join(controlledRoot, 'cancel', '.npm-cache');
await mkdir(cancelTarget, { recursive: true });
for (let index = 0; index < 5; index += 1) await writeFile(path.join(cancelTarget, `cancel-${index}.cache`), Buffer.alloc(1024, index));
const cancellationInput = await analyze(cancelTarget);
const cancellationRecommendations = cancellationInput.recommendations.filter((item) => item.type === 'CLEAN_CANDIDATE' && cancellationInput.findings.find((finding) => finding.id === item.findingId)?.kind === 'file');
const cancellationPlan = createSimulationPlan(cancellationInput.findings, cancellationInput.recommendations, cancellationRecommendations.map((item) => item.id), cancelTarget);
let cancellationRequestedAt;
const cancellationExecutor = new SafeCleanupExecutor({
  auditDirectory,
  destructiveActionsEnabled: true,
  onProgress: (progress) => {
    if (progress.completed === 1 && cancellationRequestedAt === undefined) {
      cancellationRequestedAt = performance.now();
      cancellationExecutor.cancel();
    }
  },
});
const cancellationConfirmation = await cancellationExecutor.prepare(cancellationPlan);
const cancellationReport = await cancellationExecutor.execute(cancellationConfirmation.confirmationId);
const cancellationLatencyMs = cancellationRequestedAt === undefined ? null : performance.now() - cancellationRequestedAt;
if (cancellationReport.status !== 'CANCELLED' || cancellationReport.completedItems !== 1) throw new Error('Cancellation fixture failed');

async function cleanupRemaining(target) {
  const input = await analyze(target);
  const recommendations = input.recommendations.filter((item) => item.type === 'CLEAN_CANDIDATE' && input.findings.find((finding) => finding.id === item.findingId)?.kind === 'file');
  if (recommendations.length === 0) return null;
  const plan = createSimulationPlan(input.findings, input.recommendations, recommendations.map((item) => item.id), target);
  const cleanup = new SafeCleanupExecutor({ auditDirectory, destructiveActionsEnabled: true });
  const prepared = await cleanup.prepare(plan);
  return prepared.readyItems.length ? cleanup.execute(prepared.confirmationId) : null;
}

const cleanupReports = [await cleanupRemaining(targetPath), await cleanupRemaining(cancelTarget)].filter(Boolean);
for (const filePath of [stalePath, unselectedPath, nestedPath, createdAfterConfirmationPath]) {
  try { await access(filePath); throw new Error(`Controlled cleanup left fixture file: ${filePath}`); } catch (error) { if (error?.code !== 'ENOENT') throw error; }
}
const auditBytes = (await Promise.all([temporaryReport, report, cancellationReport, ...cleanupReports].map(async (item) => (await stat(item.auditLogPath)).size))).reduce((sum, value) => sum + value, 0);
const auditEntries = (await Promise.all([temporaryReport, report, cancellationReport, ...cleanupReports].map(async (item) => (await readFile(item.auditLogPath, 'utf8')).trim().split('\n').length))).reduce((sum, value) => sum + value, 0);

console.log(JSON.stringify({
  controlledRoot,
  method: 'DELETE',
  allowlistedRule: 'cleanup.known-package-cache@1',
  controlledTemporary: {
    targetPath: temporaryTarget,
    rule: temporaryReport.items[0]?.ruleId,
    estimatedReclaimableBytes: temporaryReport.estimatedReclaimableBytes,
    actualLogicalBytesRemoved: temporaryReport.actualLogicalBytesRemoved,
    observedFreeBytesDelta: temporaryReport.observedFreeBytesDelta,
    status: temporaryReport.status,
    auditLogPath: temporaryReport.auditLogPath,
  },
  simulation: { items: simulation.items.length, estimatedReclaimableBytes: simulation.potentialReclaimableBytes },
  primaryOperation: report,
  safetyProof: {
    selectedRemoved: selectedRemoved.filter(Boolean).length,
    staleSkipped: report.items.filter((item) => item.state === 'STALE').length,
    unselectedPreservedBeforeFixtureCleanup: true,
    newFilePreservedBeforeFixtureCleanup: true,
    nestedFilePreservedBeforeFixtureCleanup: true,
  },
  performance: {
    revalidationMs: Math.round(revalidationMs * 100) / 100,
    revalidationItemsPerSecond: Math.round((confirmation.readyItems.length / revalidationMs) * 1000),
    executionMs: Math.round(executionMs * 100) / 100,
    executionItemsPerSecond: Math.round((report.items.length / executionMs) * 1000),
    cancellationLatencyMs: cancellationLatencyMs === null ? null : Math.round(cancellationLatencyMs * 100) / 100,
    auditBytes,
    auditEntries,
  },
  cancellation: cancellationReport,
  fixtureCleanupOperations: cleanupReports.map((item) => ({ operationId: item.operationId, completedItems: item.completedItems, actualLogicalBytesRemoved: item.actualLogicalBytesRemoved, auditLogPath: item.auditLogPath })),
}, null, 2));
