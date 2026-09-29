import { constants } from 'node:fs';
import { access, appendFile, lstat, mkdir, realpath, statfs, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type {
  CleanupConfirmationItem,
  CleanupConfirmationSummary,
  CleanupExecutionPlan,
  CleanupItemReport,
  CleanupProgress,
  CleanupRemovalMethod,
  CleanupReport,
  KnownOrUnknown,
  OptimizationFinding,
  SimulationPlan,
  SimulationPlanItem,
} from '../../shared/contracts.js';
import { recommendOptimization, recommendationRuleRegistry } from '../optimization/recommendation-engine.js';

export const DESTRUCTIVE_ACTIONS_ENABLED = process.env.NCL_DESTRUCTIVE_ACTIONS_ENABLED === '1';

export interface ExecutionAllowlistRule {
  ruleId: string;
  ruleVersion: number;
  allowedRisk: 'LOW';
  removalMethod: Extract<CleanupRemovalMethod, 'DELETE'>;
  fileOnly: true;
}

export const executionAllowlist: readonly ExecutionAllowlistRule[] = Object.freeze([
  { ruleId: 'cleanup.known-user-temp', ruleVersion: 1, allowedRisk: 'LOW', removalMethod: 'DELETE', fileOnly: true },
  { ruleId: 'cleanup.known-package-cache', ruleVersion: 1, allowedRisk: 'LOW', removalMethod: 'DELETE', fileOnly: true },
]);

type FileStats = Awaited<ReturnType<typeof lstat>>;
export interface CleanupFileSystem {
  lstat(filePath: string): Promise<FileStats>;
  realpath(filePath: string): Promise<string>;
  unlink(filePath: string): Promise<void>;
  access(filePath: string): Promise<void>;
  freeBytes(filePath: string): Promise<KnownOrUnknown>;
  appendAudit(filePath: string, entry: string): Promise<void>;
}

const nodeFileSystem: CleanupFileSystem = {
  lstat,
  realpath,
  unlink,
  access: (filePath) => access(filePath, constants.F_OK),
  freeBytes: async (filePath) => {
    try {
      const metrics = await statfs(filePath);
      return Number(metrics.bavail) * Number(metrics.bsize);
    } catch {
      return 'unknown';
    }
  },
  appendAudit: async (filePath, entry) => {
    await mkdir(path.dirname(filePath), { recursive: true });
    await appendFile(filePath, `${entry}\n`, { encoding: 'utf8', flag: 'a' });
  },
};

export interface SafeCleanupOptions {
  destructiveActionsEnabled?: boolean;
  auditDirectory: string;
  protectedRoots?: readonly string[];
  applicationRoot?: string;
  repositoryRoot?: string;
  confirmationTtlMs?: number;
  fileSystem?: CleanupFileSystem;
  now?: () => Date;
  onProgress?: (progress: CleanupProgress) => void;
}

type PreparedConfirmation = { summary: CleanupConfirmationSummary; expiresAtMs: number };
type Validation = { item?: CleanupConfirmationItem; report?: CleanupItemReport };

const normalized = (value: string) => path.resolve(value).replace(/[\\/]+$/g, '').toLocaleLowerCase();
const isInside = (candidate: string, root: string) => {
  const item = normalized(candidate);
  const boundary = normalized(root);
  return item === boundary || item.startsWith(`${boundary}${path.sep}`);
};
const isSystemPath = (value: string) => /(^|[\\/])(windows|program files|program files \(x86\)|programdata|boot|recovery|system volume information)([\\/]|$)/i.test(path.resolve(value));
const isSyncedPath = (value: string) => path.resolve(value).split(/[\\/]+/).some((segment) =>
  /^(onedrive(?:\s+-\s+.+)?|dropbox(?:\s+\(.+\))?|google drive)$/i.test(segment),
);
const errorCode = (error: unknown) => error && typeof error === 'object' && 'code' in error ? String(error.code) : null;
const isMissing = (error: unknown) => errorCode(error) === 'ENOENT';
const itemIdentity = (filePath: string, stats: FileStats) => `${normalized(filePath)}|${stats.size}|${stats.mtime.toISOString()}|${stats.dev}|${stats.ino}`;

const skipped = (item: SimulationPlanItem, state: CleanupItemReport['state'], reason: string, code: string | null = null): CleanupItemReport => ({
  path: item.path, ruleId: item.ruleId, ruleVersion: item.ruleVersion, state, removalMethod: 'SKIP',
  estimatedBytes: typeof item.reclaimableBytes === 'number' ? item.reclaimableBytes : 0,
  actualLogicalBytesRemoved: 0, reason, errorCode: code,
});

export function createImmutableExecutionPlan(plan: CleanupExecutionPlan): CleanupExecutionPlan {
  for (const item of plan.items) {
    Object.freeze(item.simulationItem);
    Object.freeze(item);
  }
  Object.freeze(plan.items);
  return Object.freeze(plan);
}

export class SafeCleanupExecutor {
  private readonly enabled: boolean;
  private readonly auditDirectory: string;
  private readonly protectedRoots: readonly string[];
  private readonly ttlMs: number;
  private readonly fileSystem: CleanupFileSystem;
  private readonly now: () => Date;
  private readonly onProgress?: (progress: CleanupProgress) => void;
  private readonly confirmations = new Map<string, PreparedConfirmation>();
  private cancelled = false;
  private activeOperationId: string | null = null;

  constructor(options: SafeCleanupOptions) {
    this.enabled = options.destructiveActionsEnabled ?? DESTRUCTIVE_ACTIONS_ENABLED;
    this.auditDirectory = path.resolve(options.auditDirectory);
    this.protectedRoots = [
      ...(options.protectedRoots ?? []),
      options.applicationRoot ?? path.dirname(process.execPath),
      options.repositoryRoot ?? process.cwd(),
    ].map((root) => path.resolve(root));
    this.ttlMs = options.confirmationTtlMs ?? 5 * 60_000;
    this.fileSystem = options.fileSystem ?? nodeFileSystem;
    this.now = options.now ?? (() => new Date());
    this.onProgress = options.onProgress;
  }

  async prepare(plan: SimulationPlan): Promise<CleanupConfirmationSummary> {
    if (plan.mode !== 'PREVIEW_ONLY' || !plan.targetPath || plan.requiresRevalidation !== true) {
      throw new Error('Invalid simulation plan');
    }
    const created = this.now();
    const confirmationId = randomUUID();
    const readyItems: CleanupConfirmationItem[] = [];
    const skippedItems: CleanupItemReport[] = [];
    for (const item of plan.items) {
      const result = await this.revalidate(item, plan.targetPath);
      if (result.item) {
        Object.freeze(result.item.simulationItem);
        readyItems.push(Object.freeze(result.item));
      }
      else if (result.report) skippedItems.push(result.report);
    }
    const summary: CleanupConfirmationSummary = Object.freeze({
      confirmationId,
      simulationId: plan.id,
      targetPath: path.resolve(plan.targetPath),
      createdAt: created.toISOString(),
      expiresAt: new Date(created.getTime() + this.ttlMs).toISOString(),
      executionEnabled: this.enabled,
      readyItems: Object.freeze(readyItems),
      skippedItems: Object.freeze(skippedItems),
      estimatedReclaimableBytes: readyItems.reduce((sum, item) => sum + Number(item.simulationItem.reclaimableBytes), 0),
      consequence: 'DELETE permanente de arquivos temporários/cache allowlisted. Itens alterados, protegidos ou não verificáveis serão ignorados.',
    });
    this.confirmations.set(confirmationId, { summary, expiresAtMs: created.getTime() + this.ttlMs });
    return summary;
  }

  cancel(): boolean {
    if (!this.activeOperationId) return false;
    this.cancelled = true;
    return true;
  }

  async execute(confirmationId: string): Promise<CleanupReport> {
    if (!this.enabled) throw new Error('Destructive actions are disabled by the global kill switch');
    if (this.activeOperationId) throw new Error('A cleanup operation is already active');
    const prepared = this.confirmations.get(confirmationId);
    this.confirmations.delete(confirmationId);
    if (!prepared) throw new Error('Unknown or already consumed confirmation');
    const confirmedAt = this.now();
    if (confirmedAt.getTime() > prepared.expiresAtMs) throw new Error('Cleanup confirmation expired');
    const operationId = randomUUID();
    const executionPlan = createImmutableExecutionPlan({
      operationId,
      simulationId: prepared.summary.simulationId,
      targetPath: prepared.summary.targetPath,
      createdAt: prepared.summary.createdAt,
      confirmedAt: confirmedAt.toISOString(),
      confirmationId,
      confirmationState: 'EXPLICITLY_CONFIRMED',
      items: [...prepared.summary.readyItems],
      estimatedReclaimableBytes: prepared.summary.estimatedReclaimableBytes,
    });
    const auditLogPath = path.join(this.auditDirectory, `${operationId}.jsonl`);
    this.activeOperationId = operationId;
    this.cancelled = false;
    const startedAt = this.now().toISOString();
    const freeBytesBefore = await this.fileSystem.freeBytes(executionPlan.targetPath);
    const reports: CleanupItemReport[] = [...prepared.summary.skippedItems];
    try {
      await this.audit(auditLogPath, { operationId, timestamp: startedAt, event: 'OPERATION_STARTED', executionPlan });
      for (const item of executionPlan.items) {
        if (this.cancelled) {
          const report = skipped(item.simulationItem, 'CANCELLED', 'Cancelamento solicitado antes do início do item.');
          reports.push(report);
          await this.audit(auditLogPath, { operationId, timestamp: this.now().toISOString(), event: 'ITEM_RESULT', report });
          continue;
        }
        this.progress(operationId, item.simulationItem.path, reports, executionPlan.items.length + prepared.summary.skippedItems.length);
        if (this.cancelled) {
          const report = skipped(item.simulationItem, 'CANCELLED', 'Cancelamento solicitado antes do início do item.');
          reports.push(report);
          await this.audit(auditLogPath, { operationId, timestamp: this.now().toISOString(), event: 'ITEM_RESULT', report });
          continue;
        }
        await this.audit(auditLogPath, { operationId, timestamp: this.now().toISOString(), event: 'ITEM_REVALIDATING', path: item.simulationItem.path, state: 'REVALIDATING' });
        const revalidated = await this.revalidate(item.simulationItem, executionPlan.targetPath, item.currentIdentity);
        if (!revalidated.item) {
          const report = revalidated.report ?? skipped(item.simulationItem, 'FAILED', 'Revalidação não produziu resultado.');
          reports.push(report);
          await this.audit(auditLogPath, { operationId, timestamp: this.now().toISOString(), event: 'ITEM_SKIPPED', report });
          continue;
        }
        await this.audit(auditLogPath, { operationId, timestamp: this.now().toISOString(), event: 'ITEM_READY', path: item.simulationItem.path, state: 'READY', identity: revalidated.item.currentIdentity });
        const executing = { operationId, timestamp: this.now().toISOString(), event: 'ITEM_EXECUTING', path: item.simulationItem.path, ruleId: item.simulationItem.ruleId, ruleVersion: item.simulationItem.ruleVersion, method: item.removalMethod, bytes: item.simulationItem.expectedLogicalBytes };
        try {
          await this.audit(auditLogPath, executing);
          await this.fileSystem.unlink(item.simulationItem.path);
          let absent = false;
          try { await this.fileSystem.access(item.simulationItem.path); }
          catch (error) { absent = isMissing(error); }
          const report = absent
            ? { ...skipped(item.simulationItem, 'COMPLETED', 'Arquivo removido e ausência pós-operação verificada.'), removalMethod: item.removalMethod, actualLogicalBytesRemoved: item.simulationItem.expectedLogicalBytes }
            : skipped(item.simulationItem, 'FAILED', 'A chamada retornou, mas o arquivo ainda existe.', 'POST_VERIFY_FAILED');
          reports.push(report);
          await this.audit(auditLogPath, { operationId, timestamp: this.now().toISOString(), event: 'ITEM_RESULT', report });
        } catch (error) {
          const report = skipped(item.simulationItem, errorCode(error) === 'EBUSY' ? 'SKIPPED' : 'FAILED', error instanceof Error ? error.message : String(error), errorCode(error));
          reports.push(report);
          await this.audit(auditLogPath, { operationId, timestamp: this.now().toISOString(), event: 'ITEM_RESULT', report });
        }
      }
    } finally {
      this.activeOperationId = null;
    }
    const freeBytesAfter = await this.fileSystem.freeBytes(executionPlan.targetPath);
    const completedAt = this.now().toISOString();
    const completedItems = reports.filter((item) => item.state === 'COMPLETED').length;
    const failedItems = reports.filter((item) => item.state === 'FAILED').length;
    const cancelledItems = reports.filter((item) => item.state === 'CANCELLED').length;
    const skippedItems = reports.filter((item) => ['SKIPPED', 'STALE'].includes(item.state)).length;
    const status = cancelledItems > 0 ? 'CANCELLED' : failedItems > 0 || skippedItems > 0 ? 'PARTIAL' : 'COMPLETED';
    const report: CleanupReport = {
      operationId, simulationId: executionPlan.simulationId, targetPath: executionPlan.targetPath, status,
      startedAt, completedAt, estimatedReclaimableBytes: executionPlan.estimatedReclaimableBytes,
      actualLogicalBytesRemoved: reports.reduce((sum, item) => sum + item.actualLogicalBytesRemoved, 0),
      freeBytesBefore, freeBytesAfter,
      observedFreeBytesDelta: typeof freeBytesBefore === 'number' && typeof freeBytesAfter === 'number' ? freeBytesAfter - freeBytesBefore : 'unknown',
      completedItems, skippedItems, failedItems, cancelledItems, items: reports, auditLogPath,
    };
    await this.audit(auditLogPath, { operationId, timestamp: completedAt, event: 'OPERATION_COMPLETED', report });
    this.progress(operationId, null, reports, executionPlan.items.length + prepared.summary.skippedItems.length);
    return report;
  }

  private progress(operationId: string, currentPath: string | null, reports: readonly CleanupItemReport[], total: number) {
    this.onProgress?.({
      operationId, currentPath,
      completed: reports.filter((item) => item.state === 'COMPLETED').length,
      skipped: reports.filter((item) => ['SKIPPED', 'STALE'].includes(item.state)).length,
      failed: reports.filter((item) => item.state === 'FAILED').length,
      total, cancelled: this.cancelled,
    });
  }

  private async revalidate(item: SimulationPlanItem, targetPath: string, expectedCurrentIdentity?: string): Promise<Validation> {
    const allow = executionAllowlist.find((rule) => rule.ruleId === item.ruleId && rule.ruleVersion === item.ruleVersion);
    const registered = recommendationRuleRegistry.find((rule) => rule.id === item.ruleId && rule.version === item.ruleVersion);
    if (!allow || !registered) return { report: skipped(item, 'SKIPPED', 'Regra ou versão ausente da allowlist de execução.', 'RULE_NOT_ALLOWED') };
    if (item.risk !== allow.allowedRisk || item.intendedAction !== 'CLEAN' || typeof item.reclaimableBytes !== 'number' || !item.complete) {
      return { report: skipped(item, 'SKIPPED', 'Risco, ação, completude ou recuperabilidade não autorizados.', 'POLICY_MISMATCH') };
    }
    if (allow.fileOnly && item.findingKind !== 'file') return { report: skipped(item, 'SKIPPED', 'Diretórios não são removidos recursivamente.', 'FILE_ONLY') };
    if (!item.expectedModifiedAt) return { report: skipped(item, 'SKIPPED', 'Modified time ausente; identidade insuficiente.', 'IDENTITY_INCOMPLETE') };
    const resolvedTarget = path.resolve(targetPath);
    const resolvedItem = path.resolve(item.path);
    if (!isInside(resolvedItem, resolvedTarget) || resolvedItem === resolvedTarget) return { report: skipped(item, 'SKIPPED', 'Item fora do target autorizado.', 'OUTSIDE_TARGET') };
    if (isSystemPath(resolvedTarget) || isSystemPath(resolvedItem) || isSyncedPath(resolvedTarget) || isSyncedPath(resolvedItem)) {
      return { report: skipped(item, 'SKIPPED', 'Caminho de sistema ou sincronizado protegido.', 'PROTECTED_PATH') };
    }
    if (this.protectedRoots.some((root) => isInside(resolvedItem, root) || isInside(resolvedTarget, root))) {
      return { report: skipped(item, 'SKIPPED', 'Aplicação, repositório ou raiz configurada está protegida.', 'PROTECTED_ROOT') };
    }
    try {
      const targetStats = await this.fileSystem.lstat(resolvedTarget);
      if (targetStats.isSymbolicLink()) return { report: skipped(item, 'STALE', 'Target tornou-se link/reparse point.', 'REPARSE_POINT') };
      const targetRealPath = await this.fileSystem.realpath(resolvedTarget);
      const stats = await this.fileSystem.lstat(resolvedItem);
      if (stats.isSymbolicLink()) return { report: skipped(item, 'STALE', 'Item tornou-se link/reparse point.', 'REPARSE_POINT') };
      if (!stats.isFile()) return { report: skipped(item, 'SKIPPED', 'Somente arquivos regulares são executáveis.', 'NOT_REGULAR_FILE') };
      const itemRealPath = await this.fileSystem.realpath(resolvedItem);
      if (!isInside(itemRealPath, targetRealPath)) return { report: skipped(item, 'STALE', 'Canonicalização escapou do target autorizado.', 'PATH_ESCAPE') };
      const identity = itemIdentity(resolvedItem, stats);
      const expectedEvidence = `${normalized(item.path)}|${item.expectedLogicalBytes}|${item.expectedModifiedAt}`;
      const actualEvidence = `${normalized(item.path)}|${stats.size}|${stats.mtime.toISOString()}`;
      if (item.identityEvidence !== expectedEvidence || expectedEvidence !== actualEvidence || (expectedCurrentIdentity && expectedCurrentIdentity !== identity)) {
        return { report: skipped(item, 'STALE', 'Tamanho, modified time ou identidade mudou desde a análise.', 'STALE_DATA') };
      }
      const finding: OptimizationFinding = {
        id: item.findingId, path: item.path, name: path.basename(item.path), kind: item.findingKind,
        logicalBytes: Number(stats.size), category: item.category, context: item.context, modifiedAt: stats.mtime.toISOString(),
        classificationEvidence: item.classificationEvidence, confidence: item.confidence, complete: item.complete, itemCount: 1,
      };
      const recommendation = recommendOptimization(finding);
      if (recommendation.ruleId !== item.ruleId || recommendation.ruleVersion !== item.ruleVersion || recommendation.risk !== 'LOW' || recommendation.type !== 'CLEAN_CANDIDATE') {
        return { report: skipped(item, 'STALE', 'A regra não continua válida após revalidação.', 'RECOMMENDATION_CHANGED') };
      }
      return { item: { simulationItem: item, state: 'READY', removalMethod: allow.removalMethod, currentIdentity: identity } };
    } catch (error) {
      return { report: skipped(item, isMissing(error) ? 'STALE' : 'SKIPPED', isMissing(error) ? 'Item desapareceu desde a análise.' : error instanceof Error ? error.message : String(error), errorCode(error)) };
    }
  }

  private async audit(auditLogPath: string, value: unknown) {
    await this.fileSystem.appendAudit(auditLogPath, JSON.stringify(value));
  }
}
