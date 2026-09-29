import { access, appendFile, lstat, mkdir, readFile, readdir, realpath, rm, statfs, unlink, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { DiskScanner } from '../dist-electron/disk/scanner/disk-scanner.js';
import {
  buildOptimizationRecommendations,
  createSimulationPlan,
  extractOptimizationFindings,
} from '../dist-electron/storage/optimization/recommendation-engine.js';
import { SafeCleanupExecutor } from '../dist-electron/storage/cleanup/safe-cleanup-executor.js';

const explicitFlag = '--i-understand-this-crashes-and-deletes-controlled-fixtures';
const childFlag = '--cleanup-child';
const localAppData = process.env.LOCALAPPDATA;
if (!localAppData) throw new Error('LOCALAPPDATA is required');

async function analysis(target) {
  const scan = await new DiskScanner().scan(target, {
    maxDiagnostics: 25,
    maxNavigationDepth: 2,
    maxCriticalPoints: 500,
    analysis: { maxFilesPerCategory: 500 },
  });
  const rootAggregation = {
    path: scan.rootPath,
    analyzedBytes: scan.metrics.logicalBytes,
    criticalPoints: scan.criticalPoints,
    complete: scan.complete,
    analysis: scan.analysis,
  };
  const findings = extractOptimizationFindings(scan.analysis, [rootAggregation, ...scan.directoryAggregations]);
  const recommendations = buildOptimizationRecommendations(findings);
  return { scan, findings, recommendations };
}

async function runChild(root) {
  const target = path.join(root, '.npm-cache');
  const auditDirectory = path.join(root, 'audit');
  const input = await analysis(target);
  const findingById = new Map(input.findings.map((finding) => [finding.id, finding]));
  const selected = input.recommendations.filter((item) => findingById.get(item.findingId)?.kind === 'file' && item.risk === 'LOW');
  const plan = createSimulationPlan(input.findings, input.recommendations, selected.map((item) => item.id), target);
  const delayedFileSystem = {
    lstat,
    realpath,
    unlink: async (filePath) => { await delay(20); await unlink(filePath); },
    access,
    freeBytes: async (filePath) => { const value = await statfs(filePath); return Number(value.bavail) * Number(value.bsize); },
    appendAudit: async (filePath, entry) => { await mkdir(path.dirname(filePath), { recursive: true }); await appendFile(filePath, `${entry}\n`, 'utf8'); },
  };
  const executor = new SafeCleanupExecutor({ auditDirectory, destructiveActionsEnabled: true, fileSystem: delayedFileSystem });
  const confirmation = await executor.prepare(plan);
  if (confirmation.readyItems.length !== 200) throw new Error(`Expected 200 ready items, found ${confirmation.readyItems.length}`);
  process.stdout.write('EXECUTION_STARTED\n');
  await executor.execute(confirmation.confirmationId);
}

async function countFiles(target) {
  return (await readdir(target, { withFileTypes: true })).filter((entry) => entry.isFile()).length;
}

async function runParent() {
  if (!process.argv.includes(explicitFlag)) throw new Error('Explicit crash-fixture deletion flag is required');
  const parent = path.join(localAppData, 'NCL-06-Crash-Controlled');
  const root = path.join(parent, randomUUID());
  const target = path.join(root, '.npm-cache');
  await mkdir(target, { recursive: true });
  try {
    await Promise.all(Array.from({ length: 200 }, (_, index) =>
      writeFile(path.join(target, `crash-${String(index).padStart(3, '0')}.cache`), Buffer.alloc(1024 + index, index % 251)),
    ));
    const scriptPath = fileURLToPath(import.meta.url);
    const child = spawn(process.execPath, [scriptPath, childFlag, root], { cwd: process.cwd(), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    const markerDeadline = Date.now() + 30_000;
    while (!stdout.includes('EXECUTION_STARTED') && child.exitCode === null && Date.now() < markerDeadline) await delay(10);
    if (!stdout.includes('EXECUTION_STARTED')) throw new Error(`Child did not enter execution: ${stderr}`);
    await delay(180);
    const terminated = child.kill('SIGKILL');
    if (!terminated) throw new Error('Failed to terminate controlled cleanup child');
    await new Promise((resolve) => child.once('exit', resolve));

    const remainingFiles = await countFiles(target);
    const removedFiles = 200 - remainingFiles;
    if (removedFiles <= 0 || remainingFiles <= 0) throw new Error(`Crash boundary was not partial: removed=${removedFiles}, remaining=${remainingFiles}`);
    const auditFiles = (await readdir(path.join(root, 'audit'))).filter((name) => name.endsWith('.jsonl'));
    if (auditFiles.length !== 1) throw new Error(`Expected one audit file, found ${auditFiles.length}`);
    const auditText = await readFile(path.join(root, 'audit', auditFiles[0]), 'utf8');
    const auditEvents = auditText.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
    if (!auditEvents.some((entry) => entry.event === 'OPERATION_STARTED')) throw new Error('Audit is missing OPERATION_STARTED');
    if (!auditEvents.some((entry) => entry.event === 'ITEM_EXECUTING')) throw new Error('Audit is missing ITEM_EXECUTING');
    if (auditEvents.some((entry) => entry.event === 'OPERATION_COMPLETED')) throw new Error('Crashed operation was incorrectly marked complete');

    const restartScan = await new DiskScanner().scan(target, { maxDiagnostics: 25, maxNavigationDepth: 2 });
    if (!restartScan.complete || restartScan.metrics.files !== remainingFiles) throw new Error('Post-crash scan is inconsistent');
    console.log(JSON.stringify({
      initialFiles: 200,
      removedBeforeCrash: removedFiles,
      remainingAfterCrash: remainingFiles,
      childExitCode: child.exitCode,
      childSignalCode: child.signalCode,
      audit: {
        events: auditEvents.length,
        operationStarted: true,
        itemExecuting: true,
        operationCompleted: false,
        completedItemEvents: auditEvents.filter((entry) => entry.event === 'ITEM_RESULT' && entry.report?.state === 'COMPLETED').length,
      },
      restart: {
        scanStatus: restartScan.status,
        complete: restartScan.complete,
        files: restartScan.metrics.files,
        errors: restartScan.metrics.errors,
      },
      recoverySemantics: 'No automatic resume or rollback; analyze again and require a new explicit confirmation.',
    }, null, 2));
  } finally {
    const resolvedRoot = path.resolve(root).toLowerCase();
    const resolvedParent = path.resolve(parent).toLowerCase();
    if (resolvedRoot.startsWith(`${resolvedParent}${path.sep}`)) {
      await rm(root, { recursive: true, force: true });
    } else {
      process.exitCode = 1;
      console.error('Refusing cleanup outside controlled crash-fixture parent');
    }
  }
}

if (process.argv[2] === childFlag) await runChild(process.argv[3]);
else await runParent();
