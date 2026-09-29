import { access, lstat, mkdir, opendir, readFile, realpath, rename, rm, symlink, truncate, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DiskScanner } from '../dist-electron/disk/scanner/disk-scanner.js';
import { DiagnosticSession } from '../dist-electron/disk/critical-point-finder.js';
import {
  buildOptimizationRecommendations,
  createSimulationPlan,
  extractOptimizationFindings,
  summarizeOptimization,
} from '../dist-electron/storage/optimization/recommendation-engine.js';
import { SafeCleanupExecutor } from '../dist-electron/storage/cleanup/safe-cleanup-executor.js';

const localAppData = process.env.LOCALAPPDATA;
if (!localAppData) throw new Error('LOCALAPPDATA is required');
if (process.argv[2] !== '--i-understand-this-deletes-controlled-fixtures') {
  throw new Error('Explicit controlled-fixture deletion flag is required');
}

const root = path.join(localAppData, 'NCL-06-Controlled', randomUUID());
const auditDirectory = path.join(root, 'audit');
const created = [];
const write = async (relative, bytes, fill = 1) => {
  const filePath = path.join(root, relative);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, Buffer.alloc(bytes, fill));
  created.push(filePath);
  return filePath;
};
const sparse = async (relative, bytes) => {
  const filePath = await write(relative, 1);
  await truncate(filePath, bytes);
  return filePath;
};

async function independentWalk(target) {
  const stack = [target];
  const visited = new Set();
  let files = 0;
  let folders = 0;
  let logicalBytes = 0;
  let skippedLinks = 0;
  let errors = 0;
  while (stack.length) {
    const directory = stack.pop();
    try {
      const canonical = (await realpath(directory)).toLowerCase();
      if (visited.has(canonical)) continue;
      visited.add(canonical);
      const handle = await opendir(directory);
      for await (const entry of handle) {
        const itemPath = path.join(directory, entry.name);
        if (entry.isSymbolicLink()) { skippedLinks += 1; continue; }
        if (entry.isDirectory()) { folders += 1; stack.push(itemPath); continue; }
        if (!entry.isFile()) continue;
        try { logicalBytes += (await lstat(itemPath)).size; files += 1; } catch { errors += 1; }
      }
    } catch { errors += 1; }
  }
  return { files, folders, logicalBytes, skippedLinks, errors };
}

try {
  await Promise.all([
    write('documents/contrato.pdf', 1_003, 2),
    write('images/foto.png', 2_003, 3),
    write('video/clipe.mp4', 3_003, 4),
    write('audio/faixa.flac', 4_003, 5),
    write('archives/pacote.zip', 5_003, 6),
    write('installers/setup.msi', 6_003, 7),
    write('database/modelo.sqlite3', 7_003, 8),
    write('cad-bim/projeto.dwg', 8_003, 9),
    write('cad-bim/modelo.rvt', 9_003, 10),
    write('node_modules/pkg/index.js', 10_003, 11),
    write('.npm-cache/eligible.cache', 12_003, 12),
    write('sem-extensao', 13_003, 13),
    write('unicode/ação-東京-🚀.txt', 14_003, 14),
    sparse('large/below.iso', 100 * 1024 ** 2 - 1),
    sparse('large/exact.iso', 100 * 1024 ** 2),
    sparse('large/above.vhdx', 100 * 1024 ** 2 + 1),
  ]);

  let longDirectory = path.join(root, 'long-unicode');
  while (longDirectory.length < 285) longDirectory = path.join(longDirectory, 'segmento-ç-東京-1234567890');
  const longPath = path.join(longDirectory, 'arquivo-final.txt');
  await mkdir(longDirectory, { recursive: true });
  await writeFile(longPath, 'long-path');
  created.push(longPath);

  const linkTarget = path.join(root, 'link-target');
  await mkdir(linkTarget, { recursive: true });
  await writeFile(path.join(linkTarget, 'must-not-double-count.txt'), 'link target');
  let linkCreated = false;
  try { await symlink(linkTarget, path.join(root, 'directory-link'), 'junction'); linkCreated = true; } catch { linkCreated = false; }

  const concurrentDirectory = path.join(root, 'concurrent');
  await mkdir(concurrentDirectory, { recursive: true });
  await Promise.all(Array.from({ length: 2_000 }, (_, index) =>
    writeFile(path.join(concurrentDirectory, `item-${String(index).padStart(4, '0')}.tmp`), 'x'),
  ));

  let mutation;
  let mutationStarted = false;
  const scan = await new DiskScanner().scan(root, {
    maxDiagnostics: 50,
    maxNavigationDepth: 5,
    progressEvery: 25,
    onProgress: (progress) => {
      if (!mutationStarted && progress.files > 100) {
        mutationStarted = true;
        mutation = (async () => {
          const from = path.join(concurrentDirectory, 'item-1999.tmp');
          const to = path.join(concurrentDirectory, 'renamed-during-scan.tmp');
          try { await rename(from, to); } catch { mutationStarted = true; }
          await writeFile(path.join(concurrentDirectory, 'created-during-scan.tmp'), 'new');
        })();
      }
    },
  });
  await mutation;
  const independent = await independentWalk(root);

  const rootAggregation = {
    path: scan.rootPath,
    analyzedBytes: scan.metrics.logicalBytes,
    criticalPoints: scan.criticalPoints,
    complete: scan.complete,
    analysis: scan.analysis,
  };
  const findings = extractOptimizationFindings(scan.analysis, [rootAggregation, ...scan.directoryAggregations]);
  const recommendations = buildOptimizationRecommendations(findings);
  const summary = summarizeOptimization(findings, recommendations);
  const findingById = new Map(findings.map((finding) => [finding.id, finding]));
  const lowRisk = recommendations.filter((item) => item.risk === 'LOW');
  const cleanupTarget = path.join(root, '.npm-cache');
  const cleanupScan = await new DiskScanner().scan(cleanupTarget, { maxDiagnostics: 10, maxNavigationDepth: 2 });
  const cleanupAggregation = {
    path: cleanupScan.rootPath,
    analyzedBytes: cleanupScan.metrics.logicalBytes,
    criticalPoints: cleanupScan.criticalPoints,
    complete: cleanupScan.complete,
    analysis: cleanupScan.analysis,
  };
  const cleanupFindings = extractOptimizationFindings(cleanupScan.analysis, [cleanupAggregation, ...cleanupScan.directoryAggregations]);
  const cleanupRecommendations = buildOptimizationRecommendations(cleanupFindings);
  const cleanupFindingById = new Map(cleanupFindings.map((finding) => [finding.id, finding]));
  const selected = cleanupRecommendations.filter((item) => cleanupFindingById.get(item.findingId)?.path.endsWith('eligible.cache'));
  if (selected.length !== 1) throw new Error(`Expected one exact cleanup candidate, found ${selected.length}`);
  const plan = createSimulationPlan(cleanupFindings, cleanupRecommendations, selected.map((item) => item.id), cleanupTarget);
  const executor = new SafeCleanupExecutor({ auditDirectory, destructiveActionsEnabled: true, repositoryRoot: process.cwd() });
  const confirmation = await executor.prepare(plan);
  if (confirmation.readyItems.length !== 1) {
    const rejection = confirmation.skippedItems.map(({ state, errorCode, reason }) => ({ state, errorCode, reason }));
    throw new Error(`Controlled cleanup item was not eligible after revalidation: ${JSON.stringify(rejection)}`);
  }
  const cleanup = await executor.execute(confirmation.confirmationId);
  let removed = false;
  try { await access(path.join(root, '.npm-cache', 'eligible.cache')); } catch { removed = true; }
  const audit = await readFile(cleanup.auditLogPath, 'utf8');

  const session = new DiagnosticSession();
  session.ingest(scan);
  const diagnosis = session.diagnosis(root, root);
  const categories = Object.fromEntries(scan.analysis.categories.filter((item) => item.files > 0).map((item) => [item.category, { files: item.files, logicalBytes: item.logicalBytes }]));
  const classifiedSamples = ['contrato.pdf', 'foto.png', 'clipe.mp4', 'faixa.flac', 'pacote.zip', 'setup.msi', 'modelo.sqlite3', 'projeto.dwg', 'modelo.rvt']
    .map((name) => scan.analysis.categories.flatMap((item) => item.largestFiles).find((item) => item.name === name))
    .filter(Boolean)
    .map(({ name, category, evidence, confidence }) => ({ name, category, evidence, confidence }));

  console.log(JSON.stringify({
    fixture: { logicalOnly: true, filesCreated: created.length + 2_001, longPathLength: longPath.length, linkCreated },
    scan: { status: scan.status, complete: scan.complete, metrics: scan.metrics },
    independent,
    comparison: {
      fileDeltaBeforeControlledCleanup: scan.metrics.files - independent.files,
      folderDelta: scan.metrics.folders - independent.folders,
      logicalByteDeltaBeforeControlledCleanup: scan.metrics.logicalBytes - independent.logicalBytes,
      note: 'Concurrent rename/create can produce a bounded snapshot delta without a crash.',
    },
    diagnosis: diagnosis.principal && { kind: diagnosis.principal.kind, logicalBytes: diagnosis.principal.logicalBytes, percentage: diagnosis.principal.percentage, criticality: diagnosis.principal.criticality },
    categories,
    classifiedSamples,
    largeFiles: scan.analysis.largeFiles.map(({ name, logicalBytes, category }) => ({ name, logicalBytes, category })),
    recommendations: {
      summary,
      byRisk: Object.fromEntries(['LOW', 'REVIEW', 'HIGH', 'UNKNOWN'].map((risk) => [risk, recommendations.filter((item) => item.risk === risk).length])),
      falseLowPersonalOrUnknown: lowRisk.filter((item) => {
        const finding = findingById.get(item.findingId);
        return finding && !['CACHE', 'TEMPORARY'].includes(finding.category);
      }).length,
      selectedExactItems: plan.items.length,
      estimatedBeforeRevalidation: plan.potentialReclaimableBytes,
      eligibleAfterRevalidation: confirmation.estimatedReclaimableBytes,
    },
    cleanup: {
      status: cleanup.status,
      completedItems: cleanup.completedItems,
      skippedItems: cleanup.skippedItems,
      failedItems: cleanup.failedItems,
      estimatedReclaimableBytes: cleanup.estimatedReclaimableBytes,
      actualLogicalBytesRemoved: cleanup.actualLogicalBytesRemoved,
      observedFreeBytesDelta: cleanup.observedFreeBytesDelta,
      exactFileAbsent: removed,
      auditEvents: audit.trim().split('\n').length,
    },
  }, null, 2));
} finally {
  const expectedParent = path.join(localAppData, 'NCL-06-Controlled').toLowerCase();
  if (root.toLowerCase().startsWith(`${expectedParent}${path.sep}`)) {
    await rm(root, { recursive: true, force: true });
  } else {
    process.exitCode = 1;
    console.error('Refusing fixture cleanup outside controlled parent');
  }
}
