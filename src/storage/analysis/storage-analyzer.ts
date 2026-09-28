import type {
  AnalyzedFile,
  CategoryAnalysis,
  DevelopmentContextAnalysis,
  ExtensionAnalysis,
  StorageAnalysis,
  StorageCategory,
} from '../../shared/contracts.js';
import { storageCategories } from '../../shared/contracts.js';
import { classifyContext, classifyFile, classifyFileName, normalizedExtension } from './classification-engine.js';

export interface StorageAnalyzerOptions {
  largeFileThresholdBytes?: number;
  maxLargeFiles?: number;
  maxFilesPerCategory?: number;
  maxExtensions?: number;
}

interface MutableCategory { logicalBytes: number; files: number; largestFiles: AnalyzedFile[] }
interface MutableExtension { logicalBytes: number; files: number }

const bySize = (left: AnalyzedFile, right: AnalyzedFile) => right.logicalBytes - left.logicalBytes || left.path.localeCompare(right.path);
const extensionKey = (extension: string | null) => extension ?? '<no-extension>';

export class StorageAnalyzer {
  private readonly categories = new Map<StorageCategory, MutableCategory>();
  private readonly extensions = new Map<string, MutableExtension>();
  private readonly developmentContexts = new Map<string, MutableExtension>();
  private readonly largeFiles: AnalyzedFile[] = [];
  private logicalBytes = 0;
  private files = 0;
  private readonly largeFileThresholdBytes: number;
  private readonly maxLargeFiles: number;
  private readonly maxFilesPerCategory: number;
  private readonly maxExtensions: number;
  private readonly directoryContext;
  private readonly extensionSensitiveContext: boolean;

  constructor(readonly targetPath: string, options: StorageAnalyzerOptions = {}) {
    this.largeFileThresholdBytes = Math.max(0, options.largeFileThresholdBytes ?? 100 * 1024 ** 2);
    this.maxLargeFiles = Math.max(0, options.maxLargeFiles ?? 100);
    this.maxFilesPerCategory = Math.max(0, options.maxFilesPerCategory ?? 5);
    this.maxExtensions = Math.max(1, options.maxExtensions ?? 10_000);
    this.directoryContext = classifyContext(targetPath, null);
    this.extensionSensitiveContext = /(?:^|[\\/])(bin|obj)[\\/]?$/i.test(targetPath);
    for (const category of storageCategories) this.categories.set(category, { logicalBytes: 0, files: 0, largestFiles: [] });
  }

  observeFile(filePath: string, logicalBytes: number, dates: { modifiedAt?: Date; createdAt?: Date } = {}) {
    const name = filePath.replaceAll('/', '\\').split('\\').at(-1) ?? filePath;
    const extension = normalizedExtension(name);
    const separatorIndex = Math.max(filePath.lastIndexOf('\\'), filePath.lastIndexOf('/'));
    const fileDirectory = separatorIndex >= 0 ? filePath.slice(0, separatorIndex) : '';
    const isDirectChild = fileDirectory.replaceAll('/', '\\').toLowerCase() === this.targetPath.replaceAll('/', '\\').replace(/[\\]$/, '').toLowerCase();
    const classification = isDirectChild
      ? (this.directoryContext
          ? classifyFileName(name, this.directoryContext)
          : classifyFileName(name, this.extensionSensitiveContext ? classifyContext(this.targetPath, extension) : null))
      : classifyFile(filePath);
    const file: AnalyzedFile = {
      name, path: filePath, logicalBytes, extension,
      category: classification.category, context: classification.context,
      evidence: classification.evidence, confidence: classification.confidence,
      modifiedAt: dates.modifiedAt?.toISOString() ?? null,
      createdAt: dates.createdAt?.toISOString() ?? null,
    };
    this.logicalBytes += logicalBytes;
    this.files += 1;
    const category = this.categories.get(classification.category)!;
    category.logicalBytes += logicalBytes;
    category.files += 1;
    this.addTop(category.largestFiles, file, this.maxFilesPerCategory);
    this.addExtension(extension, logicalBytes, 1);
    if (classification.category === 'DEVELOPMENT') this.addDevelopmentContext(classification.context ?? 'other-development', logicalBytes, 1);
    if (logicalBytes >= this.largeFileThresholdBytes) this.addTop(this.largeFiles, file, this.maxLargeFiles);
    return classification;
  }

  merge(analysis: StorageAnalysis) {
    this.logicalBytes += analysis.logicalBytes;
    this.files += analysis.files;
    for (const incoming of analysis.categories) {
      const category = this.categories.get(incoming.category)!;
      category.logicalBytes += incoming.logicalBytes;
      category.files += incoming.files;
      for (const file of incoming.largestFiles) this.addTop(category.largestFiles, file, this.maxFilesPerCategory);
    }
    for (const extension of analysis.extensionsByBytes) this.addExtension(extension.extension, extension.logicalBytes, extension.files);
    for (const file of analysis.largeFiles) this.addTop(this.largeFiles, file, this.maxLargeFiles);
    for (const context of analysis.developmentContexts) this.addDevelopmentContext(context.context, context.logicalBytes, context.files);
  }

  finalize(complete: boolean, timeToFirstAnalysisMs: number | null = null): StorageAnalysis {
    const categories: CategoryAnalysis[] = storageCategories.map((category) => {
      const value = this.categories.get(category)!;
      return {
        category,
        logicalBytes: value.logicalBytes,
        files: value.files,
        percentage: complete && this.logicalBytes > 0 ? Math.round((value.logicalBytes / this.logicalBytes) * 100_00) / 100 : 'unknown',
        largestFiles: [...value.largestFiles],
      };
    });
    const extensions: ExtensionAnalysis[] = [...this.extensions.entries()].map(([key, value]) => ({
      extension: key === '<no-extension>' ? null : key,
      ...value,
    }));
    const developmentContexts: DevelopmentContextAnalysis[] = [...this.developmentContexts.entries()]
      .map(([context, value]) => ({ context, ...value }))
      .sort((left, right) => right.logicalBytes - left.logicalBytes || left.context.localeCompare(right.context));
    return {
      targetPath: this.targetPath,
      logicalBytes: this.logicalBytes,
      files: this.files,
      completeness: complete ? 'COMPLETE' : 'PARTIAL',
      categories: categories.sort((left, right) => right.logicalBytes - left.logicalBytes || left.category.localeCompare(right.category)),
      extensionsByBytes: [...extensions].sort((left, right) => right.logicalBytes - left.logicalBytes || (left.extension ?? '').localeCompare(right.extension ?? '')),
      extensionsByCount: [...extensions].sort((left, right) => right.files - left.files || right.logicalBytes - left.logicalBytes),
      extensionCount: extensions.length,
      largeFiles: [...this.largeFiles],
      developmentContexts,
      timeToFirstAnalysisMs,
    };
  }

  private addTop(target: AnalyzedFile[], file: AnalyzedFile, limit: number) {
    if (limit === 0) return;
    target.push(file);
    target.sort(bySize);
    if (target.length > limit) target.length = limit;
  }

  private addExtension(extension: string | null, logicalBytes: number, files: number) {
    let key = extensionKey(extension);
    if (!this.extensions.has(key) && this.extensions.size >= this.maxExtensions) key = '<other-extensions>';
    const current = this.extensions.get(key) ?? { logicalBytes: 0, files: 0 };
    current.logicalBytes += logicalBytes;
    current.files += files;
    this.extensions.set(key, current);
  }

  private addDevelopmentContext(context: string, logicalBytes: number, files: number) {
    const group = context === 'build' || context === 'dist' ? 'build/dist' : context === 'bin' || context === 'obj' ? 'bin/obj' : context;
    const current = this.developmentContexts.get(group) ?? { logicalBytes: 0, files: 0 };
    current.logicalBytes += logicalBytes;
    current.files += files;
    this.developmentContexts.set(group, current);
  }
}
